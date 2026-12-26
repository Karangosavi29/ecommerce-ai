import { z } from "zod";
import { validateBody } from "../utils/validate.js";

const registerSchema = z.object({
    name: z.string().trim().min(1, "Name is required").max(80),
    email: z.string().trim().toLowerCase().email("Invalid email address"),
    password: z.string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
    phone: z.string().trim().optional(),
});

const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email("Invalid email address"),
    password: z.string().min(1, "Password is required").max(200),
});

const updateProfileSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    email: z.string().trim().toLowerCase().email("Invalid email address").optional(),
    currentPassword: z.string().max(200).optional(),
    phone: z.string().trim().optional(),
    address: z.object({
        street: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        pincode: z.string().optional(),
    }).optional(),
});

export const validateRegister = validateBody(registerSchema);
export const validateLogin = validateBody(loginSchema);
export const validateUpdateProfile = validateBody(updateProfileSchema);