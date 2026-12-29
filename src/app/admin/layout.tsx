import type { Viewport } from "next";
import { AdminMobileNavigation } from "@/components/admin-frame";
import { Suspense, type ReactNode } from "react";
import { DemoProvider } from "@/features/demo/demo-provider";
import { localPrototype, requireWorkspace } from "@/features/workspace/access";
import { loadAdminWorkspace } from "@/features/workspace/shows";

export const viewport: Viewport = { viewportFit: "cover" };

async function ConnectedAdmin({ children }: { children: ReactNode }) {
  await requireWorkspace("admin");
  const workspace = await loadAdminWorkspace();
  return <DemoProvider workspace={workspace}>{children}</DemoProvider>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const workspace = <>{children}<Suspense fallback={null}><AdminMobileNavigation /></Suspense></>;
  if (localPrototype()) return workspace;

  return <Suspense fallback={<main className="content"><div className="card empty">Loading workspace…</div></main>}>
    <ConnectedAdmin>{workspace}</ConnectedAdmin>
  </Suspense>;
}
