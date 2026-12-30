import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  OTP_EXPIRY_MINUTES: z.coerce.number().int().positive().default(10),
  RESEND_API_KEY: z.string().optional(),
  OTP_FROM_EMAIL: z.string().optional(),
  OTP_DEV_MODE: z.string().optional().transform((v) => v === "true" || v === "1"),
  ADMIN_USERNAME: z.string().default("admin"),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_INITIAL_PASSWORD: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  ENCRYPTION_KEY: z.string().min(32).optional(),
  CSRF_SECRET: z.string().min(16).optional(),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === "production" && data.OTP_DEV_MODE) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "OTP_DEV_MODE must not be true in production", path: ["OTP_DEV_MODE"] });
  }
  if (data.NODE_ENV === "production" && !data.RESEND_API_KEY) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "RESEND_API_KEY is required in production", path: ["RESEND_API_KEY"] });
  }
});

export type Env = z.infer<typeof envSchema>;
let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${msg}`);
  }
  cached = parsed.data;
  return cached;
}
export function assertEnv(): void { getEnv(); }
