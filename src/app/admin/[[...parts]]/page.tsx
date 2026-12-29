import { Suspense } from "react";
import { AdminWorkspace } from "@/features/admin/admin-workspace";
import { localPrototype, requireWorkspace } from "@/features/workspace/access";

async function Workspace() {
  if (!localPrototype()) await requireWorkspace("admin");
  return <AdminWorkspace />;
}

export default function AdminPage() {
  return <Suspense fallback={<main className="content"><div className="card empty">Loading workspace…</div></main>}>
    <Workspace />
  </Suspense>;
}
