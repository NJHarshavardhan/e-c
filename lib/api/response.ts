import { NextResponse } from "next/server";
import type { ApiError, ApiSuccess } from "@/types/api";
import { AppError } from "@/lib/errors/app-error";
import { ZodError } from "zod";

export function success<T>(data: T, options?: { message?: string; status?: number; headers?: HeadersInit }) {
  const body: ApiSuccess<T> = { success: true, data, ...(options?.message ? { message: options.message } : {}) };
  return NextResponse.json(body, { status: options?.status ?? 200, headers: options?.headers });
}

export function error(code: string, message: string, options?: { status?: number; details?: unknown; headers?: HeadersInit }) {
  const body: ApiError = { success: false, error: { code, message, ...(options?.details !== undefined ? { details: options.details } : {}) } };
  return NextResponse.json(body, { status: options?.status ?? 400, headers: options?.headers });
}

export function validationError(details: unknown) {
  return error("VALIDATION_ERROR", "Invalid request body", { status: 422, details });
}
export function unauthorized(message = "Unauthorized") {
  return error("UNAUTHENTICATED", message, { status: 401 });
}
export function forbidden(message = "Forbidden") {
  return error("FORBIDDEN", message, { status: 403 });
}
export function notFound(message = "Not found") {
  return error("NOT_FOUND", message, { status: 404 });
}
export function conflict(message: string) {
  return error("CONFLICT", message, { status: 409 });
}
export function serverError(message = "Internal server error") {
  return error("INTERNAL_ERROR", message, { status: 500 });
}

export function fromError(e: unknown, requestId?: string) {
  const headers = requestId ? { "x-request-id": requestId } : undefined;
  if (e instanceof AppError) return error(e.code, e.message, { status: e.status, details: e.details, headers });
  if (e instanceof ZodError) return validationError(e.flatten());
  if (e instanceof SyntaxError) return error("VALIDATION_ERROR", "Malformed JSON body", { status: 400, headers });
  console.error("[api]", requestId, e);
  return serverError();
}

export function getClientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}
