import Link from "next/link";

export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        gap: "1.5rem",
      }}
    >
      <h1 style={{ fontSize: "2rem", fontWeight: 700, margin: 0 }}>
        Next.js + Supabase Auth
      </h1>
      <p style={{ color: "var(--muted)", maxWidth: 480, textAlign: "center" }}>
        Scalable structure with OTP verification, JWT sessions, query layer, and
        SQL migrations.
      </p>
      <div style={{ display: "flex", gap: "1rem" }}>
        <Link
          href="/signup"
          style={{
            background: "var(--accent)",
            color: "#fff",
            padding: "0.75rem 1.25rem",
            borderRadius: 8,
            fontWeight: 600,
          }}
        >
          Sign up
        </Link>
        <Link
          href="/login"
          style={{
            border: "1px solid var(--border)",
            padding: "0.75rem 1.25rem",
            borderRadius: 8,
            fontWeight: 600,
            color: "var(--foreground)",
          }}
        >
          Log in
        </Link>
        <Link
          href="/dashboard"
          style={{
            border: "1px solid var(--border)",
            padding: "0.75rem 1.25rem",
            borderRadius: 8,
            fontWeight: 600,
            color: "var(--foreground)",
          }}
        >
          Dashboard
        </Link>
      </div>
    </main>
  );
}
