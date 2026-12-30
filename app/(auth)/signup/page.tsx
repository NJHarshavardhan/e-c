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

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signup({ email, password, fullName: fullName || undefined });
      if (!res.success) {
        setError(res.error?.message || "Signup failed");
        return;
      }
      router.push(
        `/verify-otp?email=${encodeURIComponent(email)}&purpose=signup`
      );
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Create account"
      subtitle="We'll send a one-time code to verify your email."
    >
      {error && <Alert type="error">{error}</Alert>}
      <form onSubmit={onSubmit}>
        <Field label="Full name">
          <input
            style={inputStyle}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Jane Doe"
            autoComplete="name"
          />
        </Field>
        <Field label="Email">
          <input
            style={inputStyle}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </Field>
        <Field label="Password">
          <input
            style={inputStyle}
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
        </Field>
        <button type="submit" style={btnPrimary} disabled={loading}>
          {loading ? "Creating…" : "Sign up"}
        </button>
      </form>
      <p style={{ marginTop: "1.25rem", fontSize: 14, color: "var(--muted)" }}>
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </AuthCard>
  );
}
