import { z } from "zod";
import { validateBody, validateQuery } from "../utils/validate.js";

const createProductSchema = z.object({
    name:        z.string().trim().min(1, "Product name is required").max(200),
    description: z.string().min(1, "Description is required").max(5000),
    price:       z.coerce.number().min(0, "Price cannot be negative"),
    mrp:         z.coerce.number().min(0, "MRP cannot be negative").optional(),
    stock:       z.coerce.number().int("Stock must be a whole number").min(0).optional(),
    category:    z.string().trim().min(1, "Category is required"),
    specifications: z.string().optional(),
});

const updateProductSchema = createProductSchema.partial().extend({
    existingImages: z.string().optional(),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

const listProductsQuerySchema = z.object({
    search:   z.string().max(200).optional(),
    category: z.string().optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    page:     z.coerce.number().int().min(1).default(1),
    limit:    z.coerce.number().int().min(1).default(50), // capped at 50 by the service
});

export const validateCreateProduct  = validateBody(createProductSchema);
export const validateUpdateProduct  = validateBody(updateProductSchema);
export const validateListProducts   = validateQuery(listProductsQuerySchema);