import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(320, "Email address is too long."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(255, "Organization name is too long."),
  firstName: z
    .string()
    .trim()
    .min(1, "Enter your first name.")
    .max(100, "First name is too long."),
  lastName: z
    .string()
    .trim()
    .min(1, "Enter your last name.")
    .max(100, "Last name is too long."),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(320, "Email address is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Use no more than 72 characters."),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
