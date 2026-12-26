import { z } from "zod";
import { validateBody, validateQuery } from "../utils/validate.js";

const applyCouponSchema = z.object({
    code: z.string().trim().min(1, "Coupon code is required"),
    // accepted for older clients; the server prices the cart itself
    orderValue: z.coerce.number().min(0).optional(),
});

const createCouponSchema = z.object({
    code: z.string().trim().min(1),
    discountType: z.enum(["percentage", "flat"]),
    discountValue: z.coerce.number().min(0),
    minOrderValue: z.coerce.number().min(0).default(0),
    maxDiscountAmount: z.coerce.number().min(0).nullable().optional(),
    maxUses: z.coerce.number().int().min(1).nullable().optional(),
    maxUsesPerUser: z.coerce.number().int().min(1).default(1),
    validFrom: z.coerce.date().optional(),
    validUntil: z.coerce.date(),
}).refine((c) => c.discountType !== "percentage" || c.discountValue <= 100, {
    message: "A percentage discount cannot be more than 100",
    path: ["discountValue"],
});

// No defaults here: a partial update must not reset fields that were not sent.
const updateCouponSchema = z.object({
    code: z.string().trim().min(1).transform((c) => c.toUpperCase()),
    discountType: z.enum(["percentage", "flat"]),
    discountValue: z.coerce.number().min(0),
    minOrderValue: z.coerce.number().min(0),
    maxDiscountAmount: z.coerce.number().min(0).nullable(),
    maxUses: z.coerce.number().int().min(1).nullable(),
    maxUsesPerUser: z.coerce.number().int().min(1),
    validFrom: z.coerce.date(),
    validUntil: z.coerce.date(),
    isActive: z.boolean(),
}).partial();

export const validateApplyCoupon = validateBody(applyCouponSchema);
export const validateCreateCoupon = validateBody(createCouponSchema);
export const validateUpdateCoupon = validateBody(updateCouponSchema);
export const validatePagination = validateQuery(z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
}));