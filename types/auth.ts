import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  fullName: z.string().min(1).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
});
export const loginSchema = z.object({
  email: z.string().email().optional(),
  usernameOrEmail: z.string().min(1).optional(),
  password: z.string().min(1, "Password is required"),
}).refine((d) => d.email || d.usernameOrEmail, { message: "Email or username is required" });
export const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, "OTP must be 6 digits"),
  purpose: z.enum(["signup", "login", "reset"]),
});
export const resendOtpSchema = z.object({
  email: z.string().email(),
  purpose: z.enum(["signup", "login", "reset"]),
});
export const requestResetSchema = z.object({ email: z.string().email() });
export const setPasswordSchema = z.object({
  resetToken: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type JwtPayload = { sub: string; email: string; jti: string; iat: number; exp: number; purpose?: string };
