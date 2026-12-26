import { z } from "zod";
import { validateBody } from "../utils/validate.js";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const updateHomeSectionSchema = z.object({
  productIds: z
    .array(z.string().regex(objectIdRegex, "Invalid product id"))
    .max(20, "A section can hold at most 20 products"),
});

export const validateUpdateHomeSection = validateBody(updateHomeSectionSchema);