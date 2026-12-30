"use client";

import { useCallback, useEffect, useState } from "react";

type ProductType = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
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

export default function ProductTypesPage() {
  const [items, setItems] = useState<ProductType[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const body = await api<ProductType[]>("/api/v1/org/product-types");
    if (!body.success) {
      setError(body.error?.message || "Failed (need org membership or admin with organizationId)");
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
    const body = await api<ProductType>("/api/v1/org/product-types", {
      method: "POST",
      body: JSON.stringify({ name }),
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
        <h1 className="text-2xl font-semibold">Product types</h1>
        <p className="text-sm text-zinc-600">
          Define types (clothing, electronics, …) and their attributes without code changes.
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <form onSubmit={create} className="flex gap-3 items-end">
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm disabled:opacity-50"
        >
          Add type
        </button>
      </form>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-800">
        {items.length === 0 && (
          <li className="p-4 text-zinc-500 text-sm">No product types yet</li>
        )}
        {items.map((t) => (
          <li key={t.id} className="p-4 flex justify-between">
            <div>
              <div className="font-medium">{t.name}</div>
              <div className="text-xs font-mono text-zinc-500">{t.slug}</div>
            </div>
            <a href={`/org/product-types`} className="text-sm text-zinc-600 hover:underline">
              Manage attributes via API
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
