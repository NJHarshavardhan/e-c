import type { ReactNode } from "react";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200 dark:border-zinc-800 px-4 py-3 flex items-center justify-between">
        <div className="font-semibold tracking-tight">Platform Admin</div>
        <nav className="flex gap-4 text-sm">
          <a href="/admin" className="hover:underline">Dashboard</a>
          <a href="/admin/organizations" className="hover:underline">Organizations</a>
          <a href="/admin/plans" className="hover:underline">Plans</a>
          <a href="/admin/logs" className="hover:underline">Logs</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
