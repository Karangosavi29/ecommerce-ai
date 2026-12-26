import { z } from "zod";
import { validateBody } from "../utils/validate.js";

const addToWishlistSchema = z.object({
    productId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid product ID"),
});

export const validateAddToWishlist = validateBody(addToWishlistSchema);