"use client";

import { useCallback, useEffect, useState } from "react";

type Plan = {
  id: string;
  name: string;
  slug: string;
  price_minor: number;
  currency: string;
  interval: string;
  is_active: boolean;
  quotas: Record<string, number>;
};

type ApiBody<T> = { success: boolean; data?: T; error?: { message: string } };

async function api<T>(path: string, options?: RequestInit): Promise<ApiBody<T>> {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers as object) },
  });
  return res.json();
}

export default function AdminPlansPage() {
  const [items, setItems] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("999");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const body = await api<Plan[]>("/api/v1/admin/plans");
    if (!body.success) {
      setError(body.error?.message || "Failed");
      return;
    }
    setItems(body.data ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = await api<Plan>("/api/v1/admin/plans", {
      method: "POST",
      body: JSON.stringify({
        name,
        priceMinor: Math.round(parseFloat(price) * 100),
        currency: "INR",
        interval: "month",
        modules: ["dashboard", "products", "orders", "customers", "settings"],
        quotas: { products: 100, staff: 5, storage_mb: 1024 },
      }),
    });
    setBusy(false);
    if (!body.success) {
      setError(body.error?.message || "Create failed");
      return;
    }
    setName("");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Plans</h1>
        <p className="text-sm text-zinc-600">Platform subscription plans. Prices in major units.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <form onSubmit={create} className="flex flex-wrap gap-3 items-end rounded-lg border p-4 border-zinc-200 dark:border-zinc-800">
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Name</span>
          <input required value={name} onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Monthly price</span>
          <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <button type="submit" disabled={busy}
          className="rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm disabled:opacity-50">
          Create plan
        </button>
      </form>
      <table className="min-w-full text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <thead className="bg-zinc-100 dark:bg-zinc-900 text-left">
          <tr>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Slug</th>
            <th className="px-3 py-2">Price</th>
            <th className="px-3 py-2">Interval</th>
            <th className="px-3 py-2">Active</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id} className="border-t border-zinc-200 dark:border-zinc-800">
              <td className="px-3 py-2">{p.name}</td>
              <td className="px-3 py-2 font-mono text-xs">{p.slug}</td>
              <td className="px-3 py-2">{(p.price_minor / 100).toFixed(2)} {p.currency}</td>
              <td className="px-3 py-2">{p.interval}</td>
              <td className="px-3 py-2">{p.is_active ? "yes" : "no"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
