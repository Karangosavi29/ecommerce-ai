import { z } from "zod";
import { validateBody, validateQuery } from "../utils/validate.js";
import { ORDER_STATUS_TRANSITIONS } from "../constants/orderStatus.js";

const required = (label, max = 120) => z.string().trim().min(1, `${label} is required`).max(max);

const shippingAddressSchema = z.object({
    fullName: required("Full name", 80),
    phone: z.string().trim().regex(/^\d{10}$/, "Enter a valid 10-digit phone number"),
    addressLine1: required("Address line 1", 200),
    addressLine2: z.string().trim().max(200).optional(),
    city: required("City", 80),
    state: required("State", 80),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit pincode"),
});

const createOrderSchema = z.object({
    shippingAddress: shippingAddressSchema,
    orderType: z.enum(["online", "whatsapp"]),
    paymentMethod: z.string().optional(),
    notes: z.string().max(500).optional(),
    couponCode: z.string().trim().optional(),
});

const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(50),
});

const adminListSchema = paginationSchema.extend({
    status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]).optional(),
    orderType: z.enum(["online", "whatsapp"]).optional(),
});

const updateStatusSchema = z.object({
    orderStatus: z.enum(Object.keys(ORDER_STATUS_TRANSITIONS)),
});

export const validateCreateOrder    = validateBody(createOrderSchema);
export const validatePagination     = validateQuery(paginationSchema);
export const validateAdminOrderList = validateQuery(adminListSchema);
export const validateUpdateStatus   = validateBody(updateStatusSchema);