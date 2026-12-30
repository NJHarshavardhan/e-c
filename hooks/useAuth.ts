"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicUser } from "@/types/api";

type ApiBody<T> = {
  success: boolean;
  data?: T;
  message?: string;
  error?: { code: string; message: string; details?: unknown };
};

async function api<T>(path: string, options?: RequestInit): Promise<ApiBody<T>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });
  return res.json();
}

export function useAuth() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const body = await api<PublicUser>("/api/auth/me");
    if (body.success && body.data) {
      setUser(body.data);
      return body.data;
    }
    setUser(null);
    return null;
  }, []);

  useEffect(() => {
    loadMe().finally(() => setLoading(false));
  }, [loadMe]);

  /** Compatible with login page: accepts object or (identifier, password). Returns full API body. */
  const login = async (
    input: { email?: string; password: string; usernameOrEmail?: string } | string,
    passwordArg?: string
  ): Promise<ApiBody<{
    user?: PublicUser;
    requiresOtp?: boolean;
    mustChangePassword?: boolean;
    email?: string;
    message?: string;
    accessToken?: string;
  }>> => {
    const payload =
      typeof input === "string"
        ? {
            usernameOrEmail: input,
            email: input.includes("@") ? input : undefined,
            password: passwordArg || "",
          }
        : {
            email: input.email,
            usernameOrEmail: input.usernameOrEmail || input.email,
            password: input.password,
          };

    const body = await api<{
      user?: PublicUser;
      requiresOtp?: boolean;
      mustChangePassword?: boolean;
      email?: string;
      message?: string;
      accessToken?: string;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (body.success && body.data?.user) {
      setUser(body.data.user);
      if (body.data.mustChangePassword) {
        // caller may redirect
      }
    }
    return body;
  };

  const signup = async (input: {
    email: string;
    password: string;
    fullName?: string;
    phone?: string;
  }) => {
    return api("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    });
  };

  const verifyOtp = async (input: {
    email: string;
    code: string;
    purpose: "signup" | "login" | "reset";
  }) => {
    const body = await api<{
      user?: PublicUser;
      accessToken?: string;
      flow?: string;
      resetToken?: string;
    }>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (body.success && body.data?.user) setUser(body.data.user);
    return body;
  };

  const resendOtp = async (email: string, purpose: "signup" | "login" | "reset") => {
    return api("/api/auth/resend-otp", {
      method: "POST",
      body: JSON.stringify({ email, purpose }),
    });
  };

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const body = await api<{ message: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!body.success) throw new Error(body.error?.message || "Failed");
    setUser(null);
    return body.data;
  };

  return {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    signup,
    verifyOtp,
    resendOtp,
    logout,
    loadMe,
    changePassword,
  };
}
