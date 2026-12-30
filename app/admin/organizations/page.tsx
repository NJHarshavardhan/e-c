"use client";

import { useCallback, useEffect, useState } from "react";

type Org = {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan_id: string | null;
  created_at: string;
};

type ApiBody<T> = {
  success: boolean;
  data?: T;
  error?: { message: string };
};

async function api<T>(path: string, options?: RequestInit): Promise<ApiBody<T>> {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers as object) },
  });
  return res.json();
}

export default function AdminOrganizationsPage() {
  const [items, setItems] = useState<Org[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const body = await api<{ items: Org[] }>("/api/v1/admin/organizations");
    if (!body.success) {
      setError(body.error?.message || "Failed to load");
      return;
    }
    setItems(body.data?.items ?? []);
    setError(null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createOrg(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = await api<Org>("/api/v1/admin/organizations", {
      method: "POST",
      body: JSON.stringify({ name, slug: slug || undefined }),
    });
    setBusy(false);
    if (!body.success) {
      setError(body.error?.message || "Create failed");
      return;
    }
    setName("");
    setSlug("");
    await load();
  }

  async function act(id: string, action: "approve" | "suspend") {
    const body = await api(`/api/v1/admin/organizations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    });
    if (!body.success) {
      setError(body.error?.message || "Action failed");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Organizations</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Create, approve, and suspend tenant stores.
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={createOrg} className="flex flex-wrap gap-3 items-end rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
        <label className="text-sm">
          <span className="block text-zinc-600 mb-1">Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="block text-zinc-600 mb-1">Slug (optional)</span>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="auto-from-name"
            className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          Create
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-100 dark:bg-zinc-900 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Slug</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                  No organizations yet
                </td>
              </tr>
            )}
            {items.map((o) => (
              <tr key={o.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="px-3 py-2">{o.name}</td>
                <td className="px-3 py-2 font-mono text-xs">{o.slug}</td>
                <td className="px-3 py-2">
                  <span
                    className={
                      o.status === "active"
                        ? "text-green-700 dark:text-green-400"
                        : o.status === "suspended"
                          ? "text-red-600"
                          : "text-amber-700"
                    }
                  >
                    {o.status}
                  </span>
                </td>
                <td className="px-3 py-2 text-zinc-500">
                  {new Date(o.created_at).toLocaleDateString()}
                </td>
                <td className="px-3 py-2 space-x-2">
                  {o.status !== "active" && (
                    <button
                      type="button"
                      onClick={() => act(o.id, "approve")}
                      className="text-green-700 hover:underline"
                    >
                      Approve
                    </button>
                  )}
                  {o.status === "active" && (
                    <button
                      type="button"
                      onClick={() => act(o.id, "suspend")}
                      className="text-red-600 hover:underline"
                    >
                      Suspend
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
