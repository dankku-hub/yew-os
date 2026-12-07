"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CalendarDays, CheckSquare, FolderKanban, LayoutDashboard, PackageCheck, Settings, Shirt, Store } from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/admin/shows", label: "Shows & Events", icon: CalendarDays },
  { href: "/admin/merch", label: "Merch", icon: Shirt },
  { href: "/admin/orders", label: "Orders", icon: PackageCheck },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
];

export function DemoBanner() { return <div className="demo-strip"><strong>Demo mode</strong> · Changes are saved in this browser only <span style={{ opacity: .65 }}>· No payment or real service is connected</span></div>; }

export function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = items.find((item) => item.href === pathname)?.label ?? (pathname.startsWith("/admin/projects/") ? "Projects" : pathname.startsWith("/admin/shows/") ? "Shows & Events" : pathname.startsWith("/admin/merch/") ? "Merch" : pathname.startsWith("/admin/orders/") ? "Orders" : "Settings");
  return <><DemoBanner /><div className="admin-frame">
    <aside className="sidebar">
      <Link href="/admin" className="brand"><span className="brand-mark">Y</span><span>YEW OS</span></Link>
      <div className="side-label">Workspace</div>
      <nav className="side-nav" aria-label="Admin navigation">{items.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "active" : ""}`}><span className="side-icon"><Icon size={15} strokeWidth={1.8} /></span>{label}</Link>)}</nav>
      <div className="sidebar-bottom"><Link href="/admin/settings" className={`side-link ${pathname.startsWith("/admin/settings") ? "active" : ""}`}><span className="side-icon"><Settings size={15} strokeWidth={1.8} /></span>Settings</Link><div className="sidebar-person"><span className="avatar">DN</span><span>Dan N. <span style={{ display: "block", color: "#999", marginTop: 2, fontSize: 9 }}>Workspace admin · demo</span></span></div></div>
    </aside>
    <div className="admin-main"><header className="topbar"><div className="breadcrumbs">YEW OS <span style={{ margin: "0 7px", color: "#bbb" }}>/</span> <strong>{current}</strong></div><div className="topbar-actions"><Link className="btn btn-small" href="/store"><Store size={13} /> Store preview</Link><span className="avatar">DN</span></div></header>{children}</div>
    <nav className="mobile-nav" aria-label="Mobile navigation">{items.slice(0, 4).map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-label={label} className={pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "active" : ""}><span className="side-icon"><Icon size={16} /></span>{label === "Shows & Events" ? "Shows" : label}</Link>)}<Link href="/admin/orders" aria-label="Orders" className={pathname.startsWith("/admin/orders") ? "active" : ""}><span className="side-icon"><PackageCheck size={16} /></span>Orders</Link></nav>
  </div></>;
}

export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return <div className="heading-row"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="page-title">{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>{action}</div>;
}

export function StatusBadge({ children }: { children: React.ReactNode }) {
  const value = String(children);
  const tone = ["Done", "Completed", "Confirmed", "Published", "Payment Verified", "Shipped"].includes(value) ? "badge-green" : ["Urgent", "Cancelled", "Refunded"].includes(value) ? "badge-red" : ["Review", "Pending", "Pending Payment", "Payment Submitted", "Draft", "On Hold"].includes(value) ? "badge-warn" : "";
  return <span className={`badge ${tone}`}>{children}</span>;
}
