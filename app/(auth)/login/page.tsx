"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AuthCard,
  Field,
  inputStyle,
  btnPrimary,
  Alert,
} from "@/components/auth/AuthCard";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await login({ email, password });
      if (!res.success) {
        setError(res.error?.message || "Login failed");
        return;
      }
      if (res.data?.requiresOtp) {
        router.push(
          `/verify-otp?email=${encodeURIComponent(res.data.email || email)}&purpose=login`
        );
        return;
      }
      if (res.data?.mustChangePassword) {
        router.push("/change-password");
        return;
      }
      const role = res.data?.user?.role;
      if (role === "super_admin") router.push("/admin");
      else if (role === "org_owner" || role === "org_manager" || role === "org_staff") {
        router.push("/org");
      } else {
        router.push("/dashboard");
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Welcome back" subtitle="Sign in with email or username.">
      {error && <Alert type="error">{error}</Alert>}
      <form onSubmit={onSubmit}>
        <Field label="Email or username">
          <input
            style={inputStyle}
            type="text"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password">
          <input
            style={inputStyle}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <button type="submit" style={btnPrimary} disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p style={{ marginTop: "1rem", fontSize: 14 }}>
        <Link href="/signup">Create account</Link>
        {" · "}
        <Link href="/login">Forgot password? use request-reset API</Link>
      </p>
    </AuthCard>
  );
}
