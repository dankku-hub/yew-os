"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { usePathname } from "next/navigation";
import { CalendarDays, ContactRound, Menu, Settings } from "lucide-react";

const teamItems = [{ href: "/team/shows", label: "Shows & Events", icon: CalendarDays }];
const items = [
  { href: "/admin/shows", label: "Shows & Events", icon: CalendarDays },
  { href: "/admin/contacts", label: "Contact Database", icon: ContactRound },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function DemoBanner() { return <div className="demo-strip"><strong>Demo mode</strong> · Changes stay in this browser</div>; }

function matchesNavigation(pathname: string, href: string) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
}

export function AdminMobileNavigation() {
  const pathname = usePathname();
  const selected = items.findIndex(({ href }) => matchesNavigation(pathname, href));
  return <nav className="admin-mobile-dock" aria-label="Mobile navigation">
    <div className="admin-dock-glass admin-dock-bar">
      <div className="admin-dock-track" style={{ "--active-tab": selected < 0 ? 2 : selected } as CSSProperties}>
        <span className="admin-dock-highlight" aria-hidden="true" />
        {items.map(({ href, label, icon: Icon }, index) => <Link key={href} href={href}
          className="admin-dock-tab" aria-label={label} aria-current={selected === index ? "page" : undefined}
          data-active={selected === index}>
          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
        </Link>)}
      </div>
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
  const home = team ? "/team/shows" : "/admin/shows";
  const current = team ? "Shows & Events" : items.find(item => matchesNavigation(pathname, item.href))?.label ?? "Settings";
  return <div className="admin-frame" data-workspace={team ? "team" : "admin"}>
    <aside className="sidebar">
      <Link href={home} className="brand">YEW OS · Show</Link>
      <div className="side-label">Workspace</div>
      <nav className="side-nav" aria-label={team ? "Team navigation" : "Admin navigation"}>{(team ? teamItems : items).map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`side-link ${pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "active" : ""}`}><span className="side-icon"><Icon size={15} strokeWidth={1.8} /></span>{label}</Link>)}</nav>
    </aside>
    <div className="admin-main"><header className="topbar"><Link className="admin-mobile-brand" href={home}>YEW OS · Show</Link><div className="breadcrumbs">YEW OS · Show <span aria-hidden="true">/</span> <strong>{current}</strong></div><div className="topbar-actions">{connected && <form action={signOut}><button className="btn btn-small">Sign out</button></form>}{team && <TeamMobileNavigation key={pathname} pathname={pathname} />}</div></header>{!connected && <DemoBanner />}{children}</div>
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
