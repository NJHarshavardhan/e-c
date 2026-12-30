"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AuthCard,
  Field,
  inputStyle,
  btnPrimary,
  btnGhost,
  Alert,
} from "@/components/auth/AuthCard";
import { useAuth } from "@/hooks/useAuth";

function VerifyOtpForm() {
  const { verifyOtp, resendOtp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") || "";
  const purpose = (params.get("purpose") as "signup" | "login" | "reset") || "signup";

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await verifyOtp({ email, code, purpose });
      if (!res.success) {
        setError(res.error?.message || "Verification failed");
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setError(null);
    setInfo(null);
    const res = await resendOtp(email, purpose);
    if (res.success) {
      setInfo("A new code has been sent.");
    } else {
      setError(res.error?.message || "Could not resend");
    }
  }

  if (!email) {
    return (
      <AuthCard title="Missing email">
        <Alert type="error">No email provided.</Alert>
        <Link href="/signup">Go to signup</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Enter OTP"
      subtitle={`We sent a 6-digit code to ${email}. In dev mode check the server console.`}
    >
      {error && <Alert type="error">{error}</Alert>}
      {info && <Alert type="success">{info}</Alert>}
      <form onSubmit={onSubmit}>
        <Field label="Verification code">
          <input
            style={{
              ...inputStyle,
              letterSpacing: "0.35em",
              fontSize: "1.25rem",
              textAlign: "center",
            }}
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            autoComplete="one-time-code"
          />
        </Field>
        <button type="submit" style={btnPrimary} disabled={loading || code.length !== 6}>
          {loading ? "Verifying…" : "Verify"}
        </button>
      </form>
      <button type="button" style={btnGhost} onClick={onResend}>
        Resend code
      </button>
      <p style={{ marginTop: "1rem", fontSize: 14, color: "var(--muted)" }}>
        <Link href="/login">Back to login</Link>
      </p>
    </AuthCard>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40 }}>Loading…</div>}>
      <VerifyOtpForm />
    </Suspense>
  );
}
