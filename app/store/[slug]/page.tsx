import { Suspense } from "react";

type Props = { params: Promise<{ slug: string }> };

async function fetchProducts(slug: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  try {
    const res = await fetch(`${base}/api/v1/store/${slug}/products`, {
      next: { revalidate: 0 },
    });
    if (!res.ok) return null;
    return res.json() as Promise<{
      success: boolean;
      data?: {
        store: { name: string; slug: string };
        items: Array<{
          id: string;
          name: string;
          slug: string;
          description: string | null;
          base_price_minor: number | null;
          currency: string;
        }>;
      };
    }>;
  } catch {
    return null;
  }
}

async function StorefrontContent({ params }: Props) {
  const { slug } = await params;
  const body = await fetchProducts(slug);
  const store = body?.data?.store;
  const items = body?.data?.items ?? [];

  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <header className="border-b px-4 py-4">
        <div className="mx-auto max-w-6xl flex items-center justify-between">
          <div className="font-semibold text-lg">{store?.name || slug}</div>
          <a href={`/store/${slug}`} className="text-sm text-zinc-600">Home</a>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">
        {!body?.success && (
          <p className="text-zinc-500">Store not found or not active.</p>
        )}
        {body?.success && items.length === 0 && (
          <p className="text-zinc-500">No products yet.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <a
              key={p.id}
              href={`/store/${slug}/p/${p.slug}`}
              className="rounded-lg border border-zinc-200 p-4 hover:shadow-sm transition"
            >
              <h2 className="font-medium">{p.name}</h2>
              {p.description && (
                <p className="text-sm text-zinc-600 line-clamp-2 mt-1">{p.description}</p>
              )}
              <p className="mt-3 font-semibold">
                {p.base_price_minor != null
                  ? `${(p.base_price_minor / 100).toFixed(2)} ${p.currency}`
                  : "See options"}
              </p>
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}

export default function StorefrontPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-white p-4 text-zinc-500">
          Loading store…
        </main>
      }
    >
      <StorefrontContent params={params} />
    </Suspense>
  );
}
