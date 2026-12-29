"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { usePathname } from "next/navigation";
import { Boxes, CalendarDays, CheckSquare, ContactRound, FileText, FolderKanban, LayoutDashboard, Menu, PackageCheck, Settings, Shirt, Store } from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/admin/shows", label: "Shows & Events", icon: CalendarDays },
];
const teamItems = [{ href: "/team/shows", label: "Shows & Events", icon: CalendarDays }];
const storeItems = [
  { href: "/store", label: "Store preview", icon: Store },
  { href: "/admin/merch", label: "Merch", icon: Shirt },
  { href: "/admin/orders", label: "Orders", icon: PackageCheck },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
];
const resources = [
  { href: "/admin/resources/year-plan", label: "Year Plan", icon: CalendarDays },
  { href: "/admin/resources/technical-rider", label: "Technical Rider", icon: FileText },
  { href: "/admin/resources/stage-plot", label: "Stage Plot", icon: FileText },
  { href: "/admin/contacts", label: "Contact Database", icon: ContactRound },
];

export function DemoBanner() { return <div className="demo-strip"><strong>Demo mode</strong> · Changes stay in this browser</div>; }

function matchesNavigation(pathname: string, href: string) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
}

const moreGroups = [
  { label: "Store", links: storeItems },
  { label: "Resources", links: resources },
  { label: "Settings", links: [{ href: "/admin/settings", label: "Settings", icon: Settings }] },
];

export function AdminMobileNavigation() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const dock = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const open = openPath === pathname;
  const primaryIndex = items.findIndex(({ href }) => matchesNavigation(pathname, href));
  const activeIndex = open || primaryIndex === -1 ? items.length : primaryIndex;

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !dock.current?.contains(event.target)) setOpenPath(null);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setOpenPath(null);
      trigger.current?.focus();
    }
    function dismissOnHistory() {
      setOpenPath(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    window.addEventListener("popstate", dismissOnHistory);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
      window.removeEventListener("popstate", dismissOnHistory);
    };
  }, [open]);

  return <nav ref={dock} className="admin-mobile-dock" aria-label="Mobile navigation">
    <div className="admin-dock-glass admin-dock-bar">
      <div className="admin-dock-track" style={{ "--active-tab": activeIndex } as CSSProperties}>
        <span className="admin-dock-highlight" aria-hidden="true" />
        {items.map(({ href, label, icon: Icon }, index) => <Link key={href} href={href}
          className="admin-dock-tab" aria-label={label} aria-current={primaryIndex === index ? "page" : undefined}
          data-active={activeIndex === index} onClick={() => setOpenPath(null)}>
          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
        </Link>)}
        <button ref={trigger} type="button" className="admin-dock-tab" aria-label="More" aria-expanded={open}
          aria-controls={panelId} data-active={activeIndex === items.length}
          onClick={() => setOpenPath(open ? null : pathname)}>
          <Menu size={22} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
    </div>
    <div id={panelId} className="admin-dock-glass admin-dock-panel" data-open={open} inert={!open}>
      {moreGroups.map(group => <div className="mobile-nav-section" role="group" aria-label={group.label} key={group.label}>
        {group.label !== "Settings" && <div className="side-label" aria-hidden="true">{group.label}</div>}
        {group.links.map(({ href, label, icon: Icon }) => {
          const active = matchesNavigation(pathname, href);
          return <Link key={href} href={href} className="admin-dock-link" aria-current={active ? "page" : undefined}
            onClick={() => { setOpenPath(null); trigger.current?.focus(); }}>
            <Icon size={17} aria-hidden="true" />{label}
          </Link>;
        })}
      </div>)}
    </div>
  </nav>;
}

function TeamMobileNavigation({ pathname }: { pathname: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  return <details ref={menu} className="mobile-menu" onKeyDown={(event) => {
    if (event.key === "Escape" && menu.current?.open) {
      menu.current.open = false;
      trigger.current?.focus();
    }
  }}>
    <summary ref={trigger} className="btn mobile-menu-trigger" aria-label="Menu"><Menu size={19} aria-hidden="true" /><span className="visually-hidden">Menu</span></summary>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      <div className="mobile-nav-section" role="group" aria-label="Workspace">
        <div className="side-label" aria-hidden="true">Workspace</div>
        {teamItems.map(({ href, label, icon: Icon }) => {
          const active = matchesNavigation(pathname, href);
          return <Link key={href} href={href} className={`side-link ${active ? "active" : ""}`} aria-current={active ? "page" : undefined} onClick={() => { if (menu.current) menu.current.open = false; }}>
            <Icon size={17} aria-hidden="true" />{label}
          </Link>;
        })}
      </div>
    </nav>
  </details>;
}

export function AdminFrame({ children, connected = false, team = false }: { children: React.ReactNode; connected?: boolean; team?: boolean }) {
  const pathname = usePathname();
  const home = team ? "/team/shows" : "/admin";
  const current = team ? "Shows & Events" : [...items, ...storeItems, ...resources].find((item) => item.href === pathname)?.label ?? (pathname.startsWith("/admin/projects/") ? "Projects" : pathname.startsWith("/admin/shows/") ? "Shows & Events" : pathname.startsWith("/admin/merch/") ? "Merch" : pathname.startsWith("/admin/orders/") ? "Orders" : pathname.startsWith("/admin/inventory") ? "Inventory" : "Settings");
  return <div className="admin-frame" data-workspace={team ? "team" : "admin"}>
    <aside className="sidebar">
      <Link href={home} className="brand">YEW OS</Link>
      <div className="side-label">Workspace</div>
      <nav className="side-nav" aria-label={team ? "Team navigation" : "Admin navigation"}>{(team ? teamItems : items).map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "active" : ""}`}><span className="side-icon"><Icon size={15} strokeWidth={1.8} /></span>{label}</Link>)}</nav>
      {!team && <><div className="side-label">Store</div><nav className="side-nav" aria-label="Store navigation">{storeItems.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${pathname === href || (href !== "/store" && pathname.startsWith(`${href}/`)) ? "active" : ""}`}><span className="side-icon"><Icon size={15} strokeWidth={1.8} /></span>{label}</Link>)}</nav>
      <div className="side-label">Resources</div><nav className="side-nav" aria-label="Resources navigation">{resources.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${pathname === href ? "active" : ""}`}><span className="side-icon"><Icon size={15} strokeWidth={1.8} /></span>{label}</Link>)}</nav>
      <div className="sidebar-bottom"><Link href="/admin/settings" className={`side-link ${pathname.startsWith("/admin/settings") ? "active" : ""}`}><span className="side-icon"><Settings size={15} strokeWidth={1.8} /></span>Settings</Link><div className="sidebar-person"><span className="avatar">DN</span><span>Dan N. <span style={{ display: "block", color: "#999", marginTop: 2, fontSize: 9 }}>{connected ? "Workspace admin" : "Workspace admin · demo"}</span></span></div></div>
      </>}
    </aside>
    <div className="admin-main"><header className="topbar"><Link className="admin-mobile-brand" href={home}>YEW OS</Link><div className="breadcrumbs">YEW OS <span aria-hidden="true">/</span> <strong>{current}</strong></div><div className="topbar-actions">{!team && <span className="avatar">DN</span>}{connected && <form action={signOut}><button className="btn btn-small">Sign out</button></form>}{team && <TeamMobileNavigation key={pathname} pathname={pathname} />}</div></header>{!connected && <DemoBanner />}{children}</div>
  </div>;
}

export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return <div className="heading-row"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="page-title">{title}</h1>{subtitle && <p className="page-subtitle">{subtitle}</p>}</div>{action}</div>;
}

export function StatusBadge({ children }: { children: React.ReactNode }) {
  const value = String(children);
  const tone = ["Done", "Completed", "Confirmed", "Published", "Payment Verified", "Shipped"].includes(value) ? "badge-green" : ["Urgent", "Cancelled", "Refunded"].includes(value) ? "badge-red" : ["Review", "Pending", "Pending Payment", "Payment Submitted", "Draft", "On Hold"].includes(value) ? "badge-warn" : "";
  return <span className={`badge ${tone}`} data-status={value}>{children}</span>;
}
