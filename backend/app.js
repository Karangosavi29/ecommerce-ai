import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRouter from "./src/routes/auth.routes.js";
import productRouter from "./src/routes/product.routes.js";
import cartRouter from "./src/routes/cart.routes.js";
import orderRouter from "./src/routes/order.routes.js";
import paymentRouter from "./src/routes/payment.routes.js";
import adminRouter from "./src/routes/admin.routes.js";
import { helmetMiddleware } from "./src/config/helmet.config.js";
import { mongoSanitizeMiddleware } from "./src/middleware/sanitize.middleware.js";
import { authLimiter, generalApiLimiter } from "./src/middleware/rateLimiter.middleware.js";
import wishlistRouter from "./src/routes/wishlist.routes.js";
import couponRouter from "./src/routes/coupon.routes.js";
import homeSectionRouter from "./src/routes/homeSection.routes.js";
import aiRouter from "./src/routes/ai.routes.js";
import multer from "multer";
import { originCheck, allowedOrigins } from "./src/middleware/originCheck.middleware.js";

const app = express();
// Render (and most hosts) sit behind a reverse proxy.
// Trust the proxy so Express can correctly determine the real client IP.
// This is important for IP-based rate limiting.
// Number of proxies in front of the API (2 if the frontend host also proxies /api)
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));

// Health check — used by uptime pingers to keep the free-tier instance warm.
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

//  Security headers
app.use(helmetMiddleware);

//  CORS
app.use(
  cors({
    origin: allowedOrigins(), // comma-separated CORS_ORIGIN
    credentials: true,
  })
);

// Body parsers
// The Razorpay webhook needs the raw, untouched request body to verify its
// HMAC signature (see payment.routes.js -> rawBodyParser). express.json()
// would otherwise parse and consume the body first, leaving nothing for the
// route-level raw parser and breaking signature verification. Skip JSON/
// urlencoded parsing for that one path so its own raw parser gets the bytes.
const WEBHOOK_PATH = "/api/v1/payment/webhook";
app.use((req, res, next) => {
  if (req.path === WEBHOOK_PATH) return next();
  express.json({ limit: "16kb" })(req, res, next);
});
app.use((req, res, next) => {
  if (req.path === WEBHOOK_PATH) return next();
  express.urlencoded({ extended: true, limit: "16kb" })(req, res, next);
});
app.use(cookieParser());
app.use((req, _res, next) => {
  req.body ??= {}; // Express 5 leaves it undefined when there is no body
  next();
});

//  Sanitize after body parsing, before routes
app.use(mongoSanitizeMiddleware);

//  Rate limiting
app.use("/api/v1/auth/login", authLimiter);
app.use("/api/v1/auth/register", authLimiter);
app.use("/api/v1", (req, res, next) => {
    // authLimiter already handled these two paths above — skip the general limiter for them
    // Razorpay's webhook is authenticated by its signature and must not be throttled
    if (["/auth/login", "/auth/register", "/payment/webhook"].includes(req.path)) return next();
    return generalApiLimiter(req, res, next);
});

app.use("/api/v1", (req, res, next) =>
  req.path === "/payment/webhook" ? next() : originCheck(req, res, next)
);

//  Routes
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/payment", paymentRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/wishlist", wishlistRouter);
app.use("/api/v1/coupons", couponRouter);
app.use("/api/v1/home-sections", homeSectionRouter);
app.use("/api/v1/ai", aiRouter);

//  404 handler
app.use((req, res, next) => {
  const err = new Error("Route not found");
  err.statusCode = 404;
  err.isOperational = true;
  next(err);
});

//  Global error handler
const describeError = (err) => {
  if (err instanceof multer.MulterError || err.message?.startsWith("Invalid file type")) return [400, err.message];
  if (err.type === "entity.parse.failed") return [400, "The request body is not valid JSON"];
  if (err.type === "entity.too.large") return [413, "The request is too large"];
  if (err.name === "CastError") return [400, `Invalid ${err.path}`];
  if (err.name === "ValidationError") return [400, Object.values(err.errors)[0]?.message || "Invalid data"];
  if (err.code === 11000) return [409, "That record already exists"];
  // Only our own errors keep their status: a provider's 401 must not log the customer out.
  if (err.isOperational) return [err.statusCode, err.message];
  return [500, "Something went wrong. Please try again."];
};

app.use((err, req, res, next) => {
  const [statusCode, message] = describeError(err);
  if (statusCode >= 500) console.error(err);

  return res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(err.errors?.length ? { errors: err.errors } : {}),
    ...(err.errorCode ? { errorCode: err.errorCode } : {}),
  });
});

export { app };