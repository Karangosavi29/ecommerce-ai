import { z } from "zod";
import { validateQuery } from "../utils/validate.js";

const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(50),
});

const productListSchema = paginationSchema.extend({
    isActive: z.enum(["true", "false"]).optional(),
});


export const validatePagination = validateQuery(paginationSchema);
export const validateProductList = validateQuery(productListSchema);