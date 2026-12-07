import { Suspense } from "react";
import { OrderStatusPage } from "@/features/store/store-pages";

export default function Page({ params }: { params: Promise<{ orderNumber: string }> }) {
  return <Suspense fallback={<main className="store-wrap"><div className="card empty">Loading order…</div></main>}><OrderRoute params={params} /></Suspense>;
}

async function OrderRoute({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  return <OrderStatusPage orderNumber={orderNumber} />;
}
