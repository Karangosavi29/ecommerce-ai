import { z } from "zod";
import { validateBody } from "../utils/validate.js";

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid product ID");

const addToCartSchema = z.object({
    productId: objectIdString,
    qty: z.coerce.number().int().min(1).max(100).default(1),
});

const updateCartItemSchema = z.object({
    productId: objectIdString,
    qty: z.coerce.number().int().min(1).max(100),
});

export const validateAddToCart      = validateBody(addToCartSchema);
export const validateUpdateCartItem = validateBody(updateCartItemSchema);