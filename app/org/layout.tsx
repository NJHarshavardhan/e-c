import type { ReactNode } from "react";

export default function OrgLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200 dark:border-zinc-800 px-4 py-3 flex items-center justify-between">
        <div className="font-semibold tracking-tight">Store Admin</div>
        <nav className="flex gap-4 text-sm">
          <a href="/org" className="hover:underline">Dashboard</a>
          <a href="/org/product-types" className="hover:underline">Product types</a>
          <a href="/org/products" className="hover:underline">Products</a>
          <a href="/org/orders" className="hover:underline">Orders</a>
          <a href="/org/settings" className="hover:underline">Settings</a>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </div>
  );
}
