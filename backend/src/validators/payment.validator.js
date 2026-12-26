import { z } from "zod";
import { validateBody } from "../utils/validate.js";

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid order ID");

const createRazorpayOrderSchema = z.object({ orderId: objectIdString });

const verifyPaymentSchema = z.object({
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
    orderId: objectIdString,
});

export const validateCreateRazorpayOrder = validateBody(createRazorpayOrderSchema);
export const validateVerifyPayment = validateBody(verifyPaymentSchema);