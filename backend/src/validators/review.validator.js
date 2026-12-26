import { z } from "zod";
import { validateBody, validateQuery } from "../utils/validate.js";

const reviewSchema = z.object({
    rating: z.coerce.number().int().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
    comment: z.string().trim().max(1000, "Comment cannot exceed 1000 characters").optional(),
});

const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const validateReview = validateBody(reviewSchema);
export const validatePagination = validateQuery(paginationSchema);