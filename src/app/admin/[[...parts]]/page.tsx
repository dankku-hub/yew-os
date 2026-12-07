import { Suspense } from "react";
import { AdminWorkspace } from "@/features/admin/admin-workspace";

export default function AdminPage() { return <Suspense fallback={<main className="content"><div className="card empty">Loading workspace…</div></main>}><AdminWorkspace /></Suspense>; }
