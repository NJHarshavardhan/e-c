"use client";

import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.5rem",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: "2rem",
        }}
      >
        <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.5rem" }}>{title}</h1>
        {subtitle && (
          <p style={{ margin: "0 0 1.5rem", color: "var(--muted)", fontSize: 14 }}>
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label style={{ display: "block", marginBottom: "1rem" }}>
      <span
        style={{
          display: "block",
          marginBottom: 6,
          fontSize: 13,
          color: "var(--muted)",
        }}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

export const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.7rem 0.85rem",
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "var(--background)",
  color: "var(--foreground)",
  outline: "none",
};

export const btnPrimary: React.CSSProperties = {
  width: "100%",
  padding: "0.75rem",
  borderRadius: 8,
  border: "none",
  background: "var(--accent)",
  color: "#fff",
  fontWeight: 600,
  cursor: "pointer",
  marginTop: "0.5rem",
};

export const btnGhost: React.CSSProperties = {
  width: "100%",
  padding: "0.65rem",
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "transparent",
  color: "var(--foreground)",
  cursor: "pointer",
  marginTop: "0.75rem",
};

export function Alert({
  type,
  children,
}: {
  type: "error" | "success" | "info";
  children: ReactNode;
}) {
  const color =
    type === "error"
      ? "var(--danger)"
      : type === "success"
        ? "var(--success)"
        : "var(--accent)";
  return (
    <div
      style={{
        padding: "0.75rem",
        borderRadius: 8,
        border: `1px solid ${color}`,
        color,
        fontSize: 14,
        marginBottom: "1rem",
      }}
    >
      {children}
    </div>
  );
}
