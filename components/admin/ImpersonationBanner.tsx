"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ImpersonationBanner({
  targetEmail,
  reason,
}: {
  targetEmail: string;
  reason?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function exit() {
    setBusy(true);
    await fetch("/api/v1/admin/impersonate", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end" }),
    });
    setBusy(false);
    router.push("/login");
  }

  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-50 bg-amber-500 text-amber-950 text-sm px-4 py-2 flex items-center justify-between shadow"
    >
      <span>
        Viewing as <strong>{targetEmail}</strong>
        {reason ? ` — ${reason}` : ""}. Actions are audited.
      </span>
      <button
        type="button"
        onClick={exit}
        disabled={busy}
        className="rounded bg-amber-950 text-amber-50 px-3 py-1 text-xs font-medium disabled:opacity-50"
      >
        Exit
      </button>
    </div>
  );
}
