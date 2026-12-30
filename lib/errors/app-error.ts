export type ErrorCode =
  | "VALIDATION_ERROR" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT"
  | "RATE_LIMITED" | "PROVIDER_ERROR" | "INTERNAL_ERROR" | "EMAIL_EXISTS"
  | "INVALID_CREDENTIALS" | "OTP_INVALID" | "OTP_EXPIRED" | "OTP_MAX_ATTEMPTS"
  | "MUST_CHANGE_PASSWORD" | "ACCOUNT_SUSPENDED" | "INSUFFICIENT_STOCK" | "PAYMENT_FAILED";

const STATUS_MAP: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 422, UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404,
  CONFLICT: 409, RATE_LIMITED: 429, PROVIDER_ERROR: 502, INTERNAL_ERROR: 500,
  EMAIL_EXISTS: 409, INVALID_CREDENTIALS: 401, OTP_INVALID: 400, OTP_EXPIRED: 400,
  OTP_MAX_ATTEMPTS: 429, MUST_CHANGE_PASSWORD: 403, ACCOUNT_SUSPENDED: 403,
  INSUFFICIENT_STOCK: 409, PAYMENT_FAILED: 402,
};

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details?: unknown;
  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_MAP[code] ?? 500;
    this.details = details;
  }
}
