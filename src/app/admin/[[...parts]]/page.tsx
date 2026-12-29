import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminWorkspace } from "@/features/admin/admin-workspace";
import { localPrototype, requireWorkspace } from "@/features/workspace/access";

type Props = { params: Promise<{ parts?: string[] }> };

async function Workspace({ params }: Props) {
  const [section] = (await params).parts ?? [];
  if (!["shows", "contacts", "settings"].includes(section)) redirect("/admin/shows");
  if (!localPrototype()) await requireWorkspace("admin");
  return <AdminWorkspace />;
}

export default function AdminPage(props: Props) {
  return <Suspense fallback={<main className="content"><div className="card empty">Loading workspace…</div></main>}>
    <Workspace {...props} />
  </Suspense>;
}
