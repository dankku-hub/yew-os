import { Suspense } from "react";
import { StoreProduct } from "@/features/store/store-pages";

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<main className="store-wrap"><div className="card empty">Loading product…</div></main>}><ProductRoute params={params} /></Suspense>;
}

async function ProductRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <StoreProduct key={slug} slug={slug} />;
}
