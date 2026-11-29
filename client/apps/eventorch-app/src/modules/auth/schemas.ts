import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters."),
  firstName: z.string().trim().min(1, "Enter your first name."),
  lastName: z.string().trim().min(1, "Enter your last name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

/** "Forgot password" step: the only input is the email to send the reset link to. */
export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

/**
 * "Choose a new password" step. Same 8-character minimum as registration; the
 * 72-character cap mirrors the backend (BCrypt ignores bytes past 72). The
 * refine runs after both fields are valid and pins the mismatch error to the
 * confirmation field so it shows under the input the user needs to fix.
 */
export const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must be 72 characters or fewer.")
      // BCrypt's real limit is 72 bytes; accented or non-Latin characters
      // take 2–4 bytes each, so check the UTF-8 length as the backend does.
      .refine((value) => new TextEncoder().encode(value).length <= 72, {
        message: "Password is too long. Use fewer special characters.",
      }),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginFormData = z.infer<typeof loginSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
