"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { btnPrimary, btnGhost } from "@/components/auth/AuthCard";

export default function DashboardPage() {
  const { user, loading, logout, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, router]);

  if (loading) {
    return (
      <main style={{ padding: "3rem", textAlign: "center" }}>Loading…</main>
    );
  }

  if (!user) return null;

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "3rem 1.5rem" }}>
      <h1 style={{ marginBottom: "0.5rem" }}>Dashboard</h1>
      <p style={{ color: "var(--muted)", marginBottom: "2rem" }}>
        You are signed in.
      </p>
      <div
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <Row label="Name" value={user.fullName || "—"} />
        <Row label="Email" value={user.email} />
        <Row label="Verified" value={user.isVerified ? "Yes" : "No"} />
        <Row label="User ID" value={user.id} />
      </div>
      <div style={{ display: "flex", gap: "0.75rem" }}>
        <Link href="/" style={{ ...btnGhost, width: "auto", textAlign: "center" }}>
          Home
        </Link>
        <button
          type="button"
          style={{ ...btnPrimary, width: "auto" }}
          onClick={async () => {
            await logout();
            router.push("/login");
          }}
        >
          Log out
        </button>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: "1rem",
        padding: "0.5rem 0",
        borderBottom: "1px solid var(--border)",
        fontSize: 14,
      }}
    >
      <span style={{ color: "var(--muted)" }}>{label}</span>
      <span style={{ wordBreak: "break-all", textAlign: "right" }}>{value}</span>
    </div>
  );
}
