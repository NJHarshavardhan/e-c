export type ApiSuccess<T> = { success: true; data: T; message?: string };
export type ApiError = { success: false; error: { code: string; message: string; details?: unknown } };
export type ApiResponse<T> = ApiSuccess<T> | ApiError;
export type AuthTokens = { accessToken: string; expiresIn: string };
export type PublicUser = {
  id: string; email: string; username: string | null; fullName: string | null;
  phone: string | null; isVerified: boolean; status: string; role: string;
  mustChangePassword: boolean; createdAt: string;
};
