import { ApiError } from "./ApiError.js";

const toApiError = (error) => {
    const errors = error.issues.map((e) => {
        const field = e.path.join(".");
        const message = e.message.startsWith("Invalid input") ? `${field || "Input"} is missing or invalid` : e.message;
        return { field, message };
    });
    return new ApiError(400, errors[0].message, errors);
};

export const validateBody = (schema) => (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) return next(toApiError(result.error));
    req.body = result.data;
    next();
};

export const validateQuery = (schema) => (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) return next(toApiError(result.error));
    // Express 5 re-parses req.query on every read, so editing it in place is silently lost.
    Object.defineProperty(req, "query", { value: result.data, writable: true, enumerable: true, configurable: true });
    next();
};