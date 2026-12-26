import { ApiError } from "../utils/ApiError.js";

export const allowedOrigins = () =>
    (process.env.CORS_ORIGIN || "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);

// CSRF protection: login cookies are sent cross-site in production, so refuse
// state-changing requests that a browser marks as coming from another website.
export const originCheck = (req, _res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (origin && !allowedOrigins().includes(origin)) {
        return next(new ApiError(403, "Request blocked: origin not allowed"));
    }
    next();
};