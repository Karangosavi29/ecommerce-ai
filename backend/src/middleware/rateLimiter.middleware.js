import rateLimit from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import redisClient from "../config/redis.js";

const makeLimiter = ({ windowMs, max, message, prefix, ...options }) =>
    rateLimit({
        passOnStoreError: true, // a Redis outage must not take the whole site down
        ...options,
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        store: new RedisStore({
            sendCommand: (...args) => redisClient.call(...args),
            prefix: `rl:${prefix}:`,
        }),

        handler: (req, res, _next, options) => {
            const resetTime = req.rateLimit?.resetTime;
            const retryAfterSeconds = resetTime
                ? Math.max(0, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
                : Math.ceil(options.windowMs / 1000);

            res.status(429).json({
                success: false,
                statusCode: 429,
                message,
                retryAfter: retryAfterSeconds,
            });
        },
    });

const isDev = process.env.NODE_ENV !== "production";

export const authLimiter = makeLimiter({
    windowMs: 5 * 60 * 1000, // was 15 min — shorter window means faster recovery from genuine typos
    max: isDev ? 1000 : 10,
    skipSuccessfulRequests: true, // only failed attempts count
    message: "Too many login attempts. Please try again shortly.",
    prefix: "auth",
});

// Looser: general API traffic
export const generalApiLimiter = makeLimiter({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.API_RATE_LIMIT) || 1000, // one page load is about 8 requests
    message: "Too many requests. Please slow down.",
    prefix: "general",
});

// Payment endpoints: tighter than general, looser than auth (legitimate retries happen here)
export const paymentLimiter = makeLimiter({
    windowMs: 10 * 60 * 1000,
    max: 20,
    message: "Too many payment attempts. Please try again shortly.",
    prefix: "payment",
});

// AI endpoints (OpenAI/Groq-backed): tight, cost-sensitive. Shared via Redis so the
// limit actually holds across multiple server instances/serverless invocations,
// unlike an in-memory counter which resets per process.
export const aiLimiter = makeLimiter({
    windowMs: 60 * 1000,
    max: 15,
    message: "Too many AI requests. Please slow down and try again in a minute.",
    prefix: "ai",
    passOnStoreError: false, // AI calls cost money, so fail closed
});

const DAY = 24 * 60 * 60 * 1000;

// Daily spending caps: per visitor, then for the whole site.
export const aiDailyLimiters = [
    makeLimiter({
        windowMs: DAY,
        max: 100,
        message: "You have reached today's AI limit. Please browse or search the catalogue instead.",
        prefix: "ai-day",
        passOnStoreError: false,
    }),
    makeLimiter({
        windowMs: DAY,
        max: Number(process.env.AI_DAILY_LIMIT) || 500,
        message: "The AI assistant has reached today's limit. Please try again tomorrow.",
        prefix: "ai-day-all",
        keyGenerator: () => "all",
        passOnStoreError: false,
    }),
];