"use client";

import { useCallback, useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  slug: string;
  status: string;
  base_price_minor: number | null;
  currency: string;
  product_type_id: string;
};

type ProductType = { id: string; name: string };

type ApiBody<T> = { success: boolean; data?: T; error?: { message: string } };

async function api<T>(path: string, options?: RequestInit): Promise<ApiBody<T>> {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers as object) },
  });
  return res.json();
}

export default function OrgProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [types, setTypes] = useState<ProductType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [typeId, setTypeId] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("0");
  const [stock, setStock] = useState("0");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, t] = await Promise.all([
      api<{ items: Product[] }>("/api/v1/org/products"),
      api<ProductType[]>("/api/v1/org/product-types"),
    ]);
    if (!p.success) {
      setError(p.error?.message || "Failed to load products");
      return;
    }
    setItems(p.data?.items ?? []);
    if (t.success) {
      setTypes(t.data ?? []);
      if (!typeId && t.data?.[0]) setTypeId(t.data[0].id);
    }
    setError(null);
  }, [typeId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const priceMinor = Math.round(parseFloat(price || "0") * 100);
    const body = await api("/api/v1/org/products", {
      method: "POST",
      body: JSON.stringify({
        productTypeId: typeId,
        name,
        status: "active",
        basePriceMinor: priceMinor,
        variant: {
          sku: sku || `SKU-${Date.now()}`,
          priceMinor,
          stockQuantity: parseInt(stock || "0", 10),
        },
      }),
    });
    setBusy(false);
    if (!body.success) {
      setError(body.error?.message || "Create failed");
      return;
    }
    setName("");
    setSku("");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Products</h1>
        <p className="text-sm text-zinc-600">Catalog for your store. Prices in major units (e.g. rupees).</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Name</span>
          <input required value={name} onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Type</span>
          <select required value={typeId} onChange={(e) => setTypeId(e.target.value)}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2">
            <option value="">Select type</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">SKU</span>
          <input value={sku} onChange={(e) => setSku(e.target.value)}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Price</span>
          <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="block mb-1 text-zinc-600">Stock</span>
          <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2" />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={busy || !typeId}
            className="rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm disabled:opacity-50">
            Create product
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-100 dark:bg-zinc-900 text-left">
            <tr>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Slug</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Price</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={4} className="px-3 py-6 text-center text-zinc-500">No products</td></tr>
            )}
            {items.map((p) => (
              <tr key={p.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="px-3 py-2">{p.name}</td>
                <td className="px-3 py-2 font-mono text-xs">{p.slug}</td>
                <td className="px-3 py-2">{p.status}</td>
                <td className="px-3 py-2">
                  {p.base_price_minor != null
                    ? `${(p.base_price_minor / 100).toFixed(2)} ${p.currency}`
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
