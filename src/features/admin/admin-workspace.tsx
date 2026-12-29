"use client";

import { teamFieldLabels } from "@/features/workspace/fields";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Boxes, Calculator, CalendarDays, Check, ChevronDown, Columns3, ExternalLink, List, PackageCheck, Pencil, Plus, RotateCcw, Search, Store, Trash2, Truck, UserPlus } from "lucide-react";
import { AdminFrame, PageHeading, StatusBadge } from "@/components/admin-frame";
import { positionColor, resolveShowMember } from "@/features/workspace/team-projection";
import { ShowDate } from "@/components/show-date";
import { useDemo } from "@/features/demo/demo-provider";
import type { Contact, OrderStatus, Product, Project, Resource, Show, Task, TaskStatus, WorkspaceOptions } from "@/features/demo/model";
import { bangkokToday, compareShowDates, RosterGroup, ShowMonthFilter, ShowStatusFilter, ShowDetailLayout, ShowFilters, ShowListRow, ShowListTable, ShowListTimes, ShowNotes, ShowRoster, ShowSearch } from "./show-layout";
import { formatShowBaht, ShowFinance } from "./show-finance";
import { calculateFinance, normalizePaymentStatus } from "../workspace/show-finance";
import { ShowLocation } from "./show-location";
import { RosterPerson } from "./roster-person";
import { ShowAlbum } from "./show-album";
import { googleMapLocationName } from "./map-location";
import { EditableSettingOption } from "./editable-setting-option";
import { ColorSwatch, OptionColorPicker, moveOptionColor, optionColor, withOptionColor } from "./option-colors";
import { formatMinutes, hasIncompleteTime, readShowPlanning, SettingsDisclosure, ShowPlanningFields, ShowSetlist, ShowSettings, ShowTypeLabel } from "./show-planning";

const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "THB", maximumFractionDigits: 0 }).format(n);
const dateLabel = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const id = () => crypto.randomUUID();
const taskStatuses: TaskStatus[] = ["To Do", "In Progress", "Review", "Done"];
const orderStatuses: OrderStatus[] = ["Pending Payment", "Payment Submitted", "Payment Verified", "Processing", "Shipped", "Completed", "Cancelled", "Refunded"];
type SectionFilters = { query: string; status: string; category: string; month: string };
const emptyFilters: SectionFilters = { query: "", status: "All", category: "All", month: "All" };
const formatPhone = (value: string) => { const digits = value.replace(/\D/g, "").slice(0, 10); return digits.length === 10 ? `${digits.slice(0,3)}-${digits.slice(3,6)}-${digits.slice(6)}` : digits; };
const formatAccount = (value: string) => { const digits = value.replace(/\D/g, "").slice(0, 10); return digits.length === 10 ? `${digits.slice(0,3)}-${digits[3]}-${digits.slice(4,9)}-${digits[9]}` : digits; };

export function AdminWorkspace() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { state, ready, connected, saveError, reset, saveProject, saveTask, saveShow, saveProduct, adjustStock } = useDemo();
  const [filters, setFilters] = useState<Record<string, SectionFilters>>({});
  const [view, setView] = useState("List");
  const [dialog, setDialog] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const toastTimer = useRef<number | null>(null);
  const newShowId = useRef("");
  const creatingShow = useRef(false);
  const route = pathname.split("/").filter(Boolean);
  const section = route[1] ?? "dashboard";
  const detailId = route[2];
  const showTaskFilter = section === "tasks" ? searchParams.get("show") : null;
  const { query, status: statusFilter, category, month: monthFilter } = filters[section] ?? emptyFilters;
  const setFilterValue = (key: keyof SectionFilters, value: string) => setFilters((current) => ({ ...current, [section]: { ...(current[section] ?? emptyFilters), [key]: value } }));
  const setQuery = (value: string) => setFilterValue("query", value);
  const setStatusFilter = (value: string) => setFilterValue("status", value);
  const setCategory = (value: string) => setFilterValue("category", value);
  const setMonthFilter = (value: string) => setFilterValue("month", value);
  const project = section === "projects" && detailId ? state.projects.find((item) => item.id === detailId) : undefined;
  const task = section === "tasks" && detailId ? state.tasks.find((item) => item.id === detailId) : undefined;
  const show = section === "shows" && detailId ? state.shows.find((item) => item.id === detailId) : undefined;
  const product = section === "merch" && detailId ? state.products.find((item) => item.id === detailId) : undefined;
  const order = section === "orders" && detailId ? state.orders.find((item) => item.id === detailId) : undefined;

  const filteredProjects = useMemo(() => state.projects.filter((item) => (statusFilter === "All" || item.status === statusFilter) && `${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase())), [state.projects, statusFilter, query]);
  const filteredTasks = useMemo(() => state.tasks.filter((item) => (statusFilter === "All" || item.status === statusFilter) && (!showTaskFilter || item.showId === showTaskFilter) && `${item.title} ${item.assignee} ${state.projects.find((p) => p.id === item.projectId)?.name ?? ""}`.toLowerCase().includes(query.toLowerCase())), [state.tasks, state.projects, statusFilter, showTaskFilter, query]);
  const filteredShows = useMemo(() => state.shows
    .filter((item) => (statusFilter === "All" || item.status === statusFilter) && (monthFilter === "All" || item.date.startsWith(monthFilter)) && `${item.name} ${item.venue} ${item.city} ${item.notes}`.toLowerCase().includes(query.toLowerCase()))
    .sort(compareShowDates), [state.shows, statusFilter, monthFilter, query]);
  const filteredProducts = useMemo(() => state.products.filter((item) => (category === "All" || item.category === category) && `${item.name} ${item.category} ${item.variants.map((v) => v.sku).join(" ")}`.toLowerCase().includes(query.toLowerCase())), [state.products, category, query]);
  const filteredOrders = useMemo(() => state.orders.filter((item) => (statusFilter === "All" || item.status === statusFilter) && `${item.number} ${item.customer} ${item.email}`.toLowerCase().includes(query.toLowerCase())), [state.orders, statusFilter, query]);

  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);
  const notify = (text: string) => { setMessage(text); if (toastTimer.current) window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setMessage(""), 5000); };
  const openCreate = (kind: string) => {
    if (kind === "show") newShowId.current = id();
    setDialog(kind);
    setMessage("");
  };
  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (dialog === "project") {
      const next: Project = { id: id(), name: String(data.get("name")), description: String(data.get("description")), status: String(data.get("status")) as Project["status"], dueDate: String(data.get("dueDate")), members: ["Dan"] };
      saveProject(next); notify("Project added to this demo.");
    } else if (dialog === "task") {
      const next: Task = { id: id(), title: String(data.get("title")), projectId: String(data.get("projectId")), showId: String(data.get("showId") || "") || undefined, status: String(data.get("status")) as TaskStatus, priority: String(data.get("priority")) as Task["priority"], dueDate: String(data.get("dueDate")), assignee: String(data.get("assignee")), checklist: [], comments: [] };
      saveTask(next); notify("Task added to this demo.");
    } else if (dialog === "show") {
      const venueUrl = String(data.get("venueMapUrl") ?? "").trim(); const hotelUrl = String(data.get("hotelMapUrl") ?? "").trim();
      const planning = readShowPlanning(data, state.options.showTypes);
      if (hasIncompleteTime(planning)) { notify("Enter a valid time range, for example 19:00–20:00."); return; }
      if (creatingShow.current) return;
      const next: Show = { ...planning, setlist: [], id: newShowId.current, name: String(data.get("name")).trim(), date: String(data.get("date")), notes: String(data.get("notes") ?? "").trim(), venueMapUrl: venueUrl, venueMapName: String(data.get("venueMapName") ?? "").trim(), hotelMapUrl: hotelUrl, hotelMapName: String(data.get("hotelMapName") ?? "").trim(), venue: venueUrl, city: String(data.get("city") ?? ""), organizer: "", status: String(data.get("status")) as Show["status"], fee: Number(data.get("fee") || 0), expenses: Number(data.get("expenses") || 0), projectId: "", members: state.options.defaultShowTeam.filter((member) => state.contacts.some((contact) => contact.id === member)), documents: [], photoIds: [] };
      creatingShow.current = true;
      const saved = await saveShow(next);
      creatingShow.current = false;
      if (!saved) return;
      notify(connected ? "Show saved." : "Show added to this demo.");
    } else if (dialog === "product") {
      const name = String(data.get("name"));
      const sku = String(data.get("sku")).trim().toUpperCase();
      if (state.products.some((p) => p.variants.some((v) => v.sku === sku))) { notify("That SKU already exists."); return; }
      const next: Product = { id: id(), slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`, name, description: String(data.get("description")), category: String(data.get("category")), status: String(data.get("status")) as Product["status"], image: "◉", variants: [{ id: id(), sku, size: String(data.get("size") || "One size"), color: String(data.get("color") || "Black"), price: Number(data.get("price")), cost: Number(data.get("cost") || 0), stock: Number(data.get("stock") || 0) }] };
      saveProduct(next); notify("Product added to this demo.");
    } else if (dialog === "adjust") {
      const delta = Number(data.get("delta"));
      if (!Number.isInteger(delta) || delta === 0) { notify("Enter a non-zero whole number."); return; }
      if (!adjustStock(String(data.get("variantId")), delta, String(data.get("reason")))) { notify("Adjustment rejected. Stock cannot go below zero."); return; }
      notify("Inventory movement recorded.");
    }
    setDialog(null);
    form.reset();
  };

  const page = section === "dashboard" ? <Dashboard onQuickAdd={() => openCreate("task")} />
    : section === "projects" ? project ? <ProjectDetail project={project} onAddTask={() => openCreate("task")} notify={notify} /> : <Projects projects={filteredProjects} tasks={state.tasks} query={query} setQuery={setQuery} filter={statusFilter} setFilter={setStatusFilter} onCreate={() => openCreate("project")} />
    : section === "tasks" ? task ? <TaskDetail task={task} notify={notify} /> : <Tasks tasks={filteredTasks} query={query} setQuery={setQuery} filter={statusFilter} setFilter={setStatusFilter} view={view} setView={setView} showFilter={showTaskFilter} />
    : section === "shows" ? show ? route[3] === "finance" ? <ShowFinance key={show.id} show={show} notify={notify} /> : <ShowDetail key={show.id} show={show} notify={notify} /> : <Shows shows={filteredShows} months={[...new Set(state.shows.map((item) => item.date.slice(0, 7)))].sort()} query={query} setQuery={setQuery} filter={statusFilter} setFilter={setStatusFilter} month={monthFilter} setMonth={setMonthFilter} />
    : section === "merch" ? product ? <ProductDetail product={product} notify={notify} /> : <Merch products={filteredProducts} query={query} setQuery={setQuery} category={category} setCategory={setCategory} />
    : section === "orders" ? order ? <OrderDetail order={order} notify={notify} /> : <Orders orders={filteredOrders} query={query} setQuery={setQuery} filter={statusFilter} setFilter={setStatusFilter} />
    : section === "inventory" ? <Inventory onAdjust={() => openCreate("adjust")} />
    : section === "contacts" ? <Contacts notify={notify} />
    : section === "resources" ? <Resources kind={detailId ?? "year-plan"} />
    : <>{connected && <Link className="btn" href="/admin/access">Manage users, Team visibility and Calendar</Link>}<SettingsPage onReset={reset} notify={notify} /></>;

  const headingAction = section === "projects" && !detailId ? <button className="btn btn-primary" onClick={() => openCreate("project")}><Plus size={14} /> New project</button>
    : section === "tasks" && !detailId ? <button className="btn btn-primary" onClick={() => openCreate("task")}><Plus size={14} /> New task</button>
    : section === "shows" && !detailId ? <div className="toolbar-left">{connected && <Link className="btn" href="/admin/access#team-visibility">Team visibility</Link>}<button className="btn btn-primary" onClick={() => openCreate("show")}><Plus size={14} /> New show</button></div>
    : section === "merch" && !detailId ? <button className="btn btn-primary" onClick={() => openCreate("product")}><Plus size={14} /> New product</button>
    : section === "inventory" ? <button className="btn btn-primary" onClick={() => openCreate("adjust")}><Plus size={14} /> Adjust stock</button> : null;

  return <AdminFrame connected={connected}><main className={show ? "content show-detail-content" : "content"} data-demo-ready={ready ? "true" : "false"}>
    {section !== "dashboard" && !detailId && <PageHeading title={titleFor(section)} action={ready ? headingAction : undefined} />}
    {ready ? page : <div className="card empty">Loading workspace…</div>}
    {message && <div className="toast-stack"><div role="status" className="toast">{message}</div></div>}
    {ready && dialog && <CreateDialog error={saveError} kind={dialog} projects={state.projects} shows={state.shows} products={state.products} options={state.options} onClose={() => setDialog(null)} onSubmit={submitCreate} />}
  </main></AdminFrame>;
}

function titleFor(section: string) { return ({ projects: "Projects", tasks: "Tasks", shows: "Shows & Events", merch: "Merch", orders: "Orders", inventory: "Inventory", contacts: "Contact Database", resources: "Resources", settings: "Settings" } as Record<string, string>)[section] ?? "Dashboard"; }

function Dashboard({ onQuickAdd }: { onQuickAdd: () => void }) {
  const { state } = useDemo();
  const today = bangkokToday();
  const openTasks = state.tasks.filter((t) => t.status !== "Done");
  const overdue = openTasks.filter((t) => t.dueDate < today);
  const dueToday = openTasks.filter((t) => t.dueDate === today);
  const activeProjects = state.projects.filter((p) => p.status === "In Progress");
  const upcoming = state.shows.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const recent = [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const lowStock = state.products.flatMap((p) => p.variants.filter((v) => v.stock <= 8).map((v) => ({ product: p, variant: v })));
  const sales = state.orders.filter((o) => !["Cancelled", "Refunded"].includes(o.status)).reduce((sum, order) => sum + order.items.reduce((v, item) => v + item.price * item.quantity, 0), 0);
  const nextShow = upcoming[0];
  return <><PageHeading title="Dashboard" subtitle={dateLabel(today)} action={<button className="btn btn-primary" onClick={onQuickAdd}><Plus size={14} /> Quick add task</button>} />
    <div className="dashboard-board">
      <section className="dashboard-next" aria-label="Next show">
        <h2 className="eyebrow">Next show</h2>
        {nextShow ? <>
          <div className="dashboard-show-name"><Link href={`/admin/shows/${nextShow.id}`}>{nextShow.name}</Link><ShowDate date={nextShow.date} /></div>
          <div className="dashboard-show-meta"><StatusBadge>{nextShow.status}</StatusBadge><span className="admin-mono">{nextShow.time || "Time TBD"}</span>{nextShow.city && <span>{nextShow.city}</span>}</div>
          <ShowLocation url={nextShow.venueMapUrl} name={nextShow.venueMapName} fallback={nextShow.venue !== nextShow.venueMapUrl ? nextShow.venue : ""} label="venue" />
        </> : <p className="card-meta">No upcoming shows.</p>}
      </section>
<section className="card dashboard-tasks"><div className="section-head"><h2 className="card-title">Your next tasks</h2><Link className="link-subtle card-meta" href="/admin/tasks">View all <ArrowUpRight size={12} style={{ verticalAlign: "middle" }} /></Link></div><div className="section-body">{[...openTasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5).map((task) => <TaskRow key={task.id} task={task} />)}</div></section>
      <section className="card dashboard-upcoming"><div className="section-head"><div><h2 className="card-title">Upcoming shows</h2></div><Link className="link-subtle card-meta" href="/admin/shows">View all</Link></div><div className="section-body">{upcoming.slice(1).map((show) => <Link className="list-row" key={show.id} href={`/admin/shows/${show.id}`}><span className="avatar"><CalendarDays size={13} /></span><span className="row-grow"><span className="list-row-title">{show.name}</span><span className="list-row-meta">{dateLabel(show.date)} · {show.time || "Time TBD"} · {show.venueMapName && show.venueMapName !== show.venueMapUrl ? show.venueMapName : googleMapLocationName(show.venueMapUrl) ?? (show.venue !== show.venueMapUrl ? show.venue : show.city || "Venue TBD")}</span></span><StatusBadge>{show.status}</StatusBadge></Link>)}</div></section>
      <section className="dashboard-summary" aria-label="Workspace summary">
        <h2 className="card-title">Workspace summary</h2>
        <div className="stat-grid"><Stat label="Due today" value={String(dueToday.length)} note="Tasks to move forward" /><Stat label="Overdue" value={String(overdue.length)} note="Needs a quick check" /><Stat label="Active projects" value={String(activeProjects.length)} note="Currently in motion" /><Stat label="New orders" value={String(state.orders.filter((o) => o.status === "Pending Payment" || o.status === "Payment Submitted").length)} note={`${money(sales)} demo order value`} /></div>
      </section>
      <section className="card dashboard-orders"><div className="section-head"><div><h2 className="card-title">Recent orders</h2></div><Link className="link-subtle card-meta" href="/admin/orders">View all</Link></div><div className="section-body">{recent.map((order) => <Link className="list-row" key={order.id} href={`/admin/orders/${order.id}`}><span className="avatar"><PackageCheck size={13} /></span><span className="row-grow"><span className="list-row-title">{order.number}</span><span className="list-row-meta">{order.customer} · {money(order.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span></span><StatusBadge>{order.status}</StatusBadge></Link>)}</div></section>
      <section className="card dashboard-inventory"><div className="section-head"><div><h2 className="card-title">Inventory attention</h2></div><Link className="link-subtle card-meta" href="/admin/inventory">Open inventory</Link></div><div className="section-body">{lowStock.length ? lowStock.map(({ product, variant }) => <div className="list-row" key={variant.id}><span className="avatar"><Boxes size={13} /></span><span className="row-grow"><span className="list-row-title">{product.name} · {variant.size}</span><span className="list-row-meta">{variant.sku}</span></span><StatusBadge>{variant.stock} left</StatusBadge></div>) : <div className="empty">All variants have healthy stock.</div>}</div></section>
    </div></>;
}
function Stat({ label, value, note }: { label: string; value: string; note: string }) { return <div className="card stat-card"><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>; }
function TaskRow({ task }: { task: Task }) { const { state } = useDemo(); const project = state.projects.find((p) => p.id === task.projectId); return <Link href={`/admin/tasks/${task.id}`} className="list-row"><span className="avatar">{task.assignee.slice(0, 1)}</span><span className="row-grow"><span className="list-row-title">{task.title}</span><span className="list-row-meta">{project?.name} · {task.assignee}</span></span><span className="card-meta">{dateLabel(task.dueDate)}</span><StatusBadge>{task.status}</StatusBadge></Link>; }

function Projects({ projects, tasks, query, setQuery, filter, setFilter, onCreate }: { projects: Project[]; tasks: Task[]; query: string; setQuery: (s: string) => void; filter: string; setFilter: (s: string) => void; onCreate: () => void }) {
  return <><div className="toolbar"><div className="toolbar-left"><SearchField value={query} onChange={setQuery} label="Search projects" /><select className="select filter-select" aria-label="Filter projects" value={filter} onChange={(e) => setFilter(e.target.value)}>{["All", "Planning", "In Progress", "On Hold", "Completed"].map((x) => <option key={x}>{x}</option>)}</select></div><span className="card-meta">{projects.length} projects</span></div>
    {projects.length ? <div className="project-grid">{projects.map((p) => { const projectTasks = tasks.filter((t) => t.projectId === p.id); const progress = projectTasks.length ? Math.round(projectTasks.filter((t) => t.status === "Done").length / projectTasks.length * 100) : 0; return <Link href={`/admin/projects/${p.id}`} key={p.id} className="card project-card"><div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}><div className="row-main">{p.name}</div><StatusBadge>{p.status}</StatusBadge></div><p>{p.description}</p><div className="project-progress"><span style={{ width: `${progress}%` }} /></div><div className="project-foot"><span>{projectTasks.length} tasks</span><span>Due {dateLabel(p.dueDate)}</span></div><div style={{ marginTop: 13, display: "flex", gap: 4 }}>{p.members.slice(0, 4).map((m) => <span className="avatar" key={m} title={m}>{m.slice(0, 1)}</span>)}</div></Link>; })}</div> : <div className="card empty">No projects match those filters. <button className="btn btn-small" onClick={onCreate}>Create project</button></div>}</>;
}

function DeleteRecordAction({ kind, name, message, href, remove }: {
  kind: "project" | "task" | "show"; name: string; message: string; href: string;
  remove: () => void | Promise<boolean>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function confirmRemoval() {
    if (busy || !window.confirm(`Delete ${kind} “${name}”? ${message}`)) return;
    setBusy(true);
    try {
      if (await remove() === false) return;
      router.replace(href);
    } finally {
      setBusy(false);
    }
  }

  const label = `Delete ${kind}`;
  return <button className="btn btn-quiet admin-icon" type="button" aria-label={label} title={label}
    disabled={busy} onClick={() => void confirmRemoval()}><Trash2 size={16} aria-hidden /></button>;
}

function ProjectDetail({ project, onAddTask, notify }: { project: Project; onAddTask: () => void; notify: (s: string) => void }) {
  const { state, saveProject, deleteProject } = useDemo(); const tasks = state.tasks.filter((t) => t.projectId === project.id);
  return <><Link className="btn btn-quiet btn-small" href="/admin/projects"><ArrowLeft size={13} /> Projects</Link><PageHeading title={project.name} subtitle={project.description} action={<div className="toolbar-left"><button className="btn btn-primary" onClick={onAddTask}><Plus size={13} /> Add task</button><DeleteRecordAction kind="project" name={project.name} message="Its tasks will stay in Tasks without a project." href="/admin/projects" remove={() => deleteProject(project.id)} /></div>} /><div className="stat-grid"><Stat label="Status" value={project.status} note="Project state" /><Stat label="Tasks" value={String(tasks.length)} note={`${tasks.filter((t) => t.status === "Done").length} done`} /><Stat label="Due date" value={dateLabel(project.dueDate)} note="Target date" /><Stat label="Team" value={String(project.members.length)} note={project.members.join(", ")} /></div><div className="card"><div className="section-head"><h2 className="card-title">Project tasks</h2><select aria-label="Project status" className="select filter-select" value={project.status} onChange={(e) => { saveProject({ ...project, status: e.target.value as Project["status"] }); notify("Project status updated."); }}><option>Planning</option><option>In Progress</option><option>On Hold</option><option>Completed</option></select></div><TaskTable tasks={tasks} /></div><div className="card card-pad" style={{ marginTop: 14 }}><h2 className="card-title">Project links</h2><div style={{ display: "flex", gap: 9, marginTop: 12, flexWrap: "wrap" }}><a className="btn btn-small" href="https://dropbox.com/" target="_blank" rel="noreferrer">Dropbox folder <ExternalLink size={12} /></a><span className="notice">External links are sample placeholders in this demo.</span></div></div></>;
}

function Tasks({ tasks, query, setQuery, filter, setFilter, view, setView, showFilter }: { tasks: Task[]; query: string; setQuery: (s: string) => void; filter: string; setFilter: (s: string) => void; view: string; setView: (s: string) => void; showFilter: string | null }) {
  const { state } = useDemo();
  const linkedShow = showFilter ? state.shows.find((show) => show.id === showFilter) : undefined;
  return <>{linkedShow && <div className="notice show-filter-notice">Tasks linked to <strong>{linkedShow.name}</strong><Link className="link-subtle" href="/admin/tasks">Clear filter</Link></div>}<div className="toolbar admin-command-bar task-command-bar"><div className="toolbar-left"><SearchField value={query} onChange={setQuery} label="Search tasks" /><select className="select filter-select" aria-label="Filter tasks" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="All">All statuses</option>{taskStatuses.map((x) => <option key={x}>{x}</option>)}</select></div><div className="toolbar-right"><div className="task-view-switch" role="group" aria-label="Task view"><button type="button" aria-pressed={view === "List"} className={`btn btn-small ${view === "List" ? "btn-primary" : ""}`} onClick={() => setView("List")}><List size={13} /> List</button><button type="button" aria-pressed={view === "Board"} className={`btn btn-small ${view === "Board" ? "btn-primary" : ""}`} onClick={() => setView("Board")}><Columns3 size={13} /> Board</button></div></div></div>{view === "List" ? <div className="task-list-panel"><TaskTable tasks={tasks} /></div> : <div className="kanban">{taskStatuses.map((status) => <div className="kanban-col" key={status}><div className="kanban-head">{status}<span>{tasks.filter((t) => t.status === status).length}</span></div>{tasks.filter((t) => t.status === status).map((task) => <Link className="kanban-card" href={`/admin/tasks/${task.id}`} key={task.id}>{task.title}<small>{state.projects.find((p) => p.id === task.projectId)?.name} · {dateLabel(task.dueDate)}</small></Link>)}</div>)}</div>}</>;
}
function TaskTable({ tasks }: { tasks: Task[] }) { const { state, saveTask } = useDemo(); return <div className="table-wrap"><table className="table task-table" role="table"><thead><tr role="row"><th>Task</th><th>Project</th><th>Assignee</th><th>Due date</th><th>Priority</th><th>Status</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id} role="row"><td className="task-cell-title" role="cell"><Link className="link-subtle" href={`/admin/tasks/${task.id}`}><strong>{task.title}</strong></Link></td><td className="task-cell-project" role="cell">{state.projects.find((p) => p.id === task.projectId)?.name}</td><td className="task-cell-assignee" role="cell">{task.assignee}</td><td className="task-cell-date admin-mono" role="cell">{dateLabel(task.dueDate)}</td><td className="task-cell-priority" role="cell"><StatusBadge>{task.priority}</StatusBadge></td><td className="task-cell-status" role="cell"><select className="select task-status-select" data-status={task.status} value={task.status} aria-label={`Status for ${task.title}`} onChange={(e) => saveTask({ ...task, status: e.target.value as TaskStatus })}>{taskStatuses.map((s) => <option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table>{tasks.length === 0 && <div className="empty">No tasks found.</div>}</div>; }

function TaskDetail({ task, notify }: { task: Task; notify: (s: string) => void }) {
  const { state, saveTask, deleteTask } = useDemo(); const project = state.projects.find((p) => p.id === task.projectId); const show = state.shows.find((item) => item.id === task.showId); const [comment, setComment] = useState("");
  return <><Link className="btn btn-quiet btn-small" href="/admin/tasks"><ArrowLeft size={13} /> Tasks</Link><PageHeading title={task.title} subtitle={`${project?.name ?? "No project"} · Assigned to ${task.assignee}`}
    action={<DeleteRecordAction kind="task" name={task.title} message="Its checklist and comments will be deleted." href="/admin/tasks" remove={() => deleteTask(task.id)} />} /><div className="two-col"><section className="card card-pad"><div className="toolbar"><StatusBadge>{task.priority} priority</StatusBadge><select className="select filter-select" aria-label="Task status" value={task.status} onChange={(e) => { saveTask({ ...task, status: e.target.value as TaskStatus }); notify("Task status updated."); }}>{taskStatuses.map((s) => <option key={s}>{s}</option>)}</select></div><div className="card-meta">Due {dateLabel(task.dueDate)}</div><h2 className="card-title" style={{ marginTop: 22 }}>Checklist</h2>{task.checklist.length ? task.checklist.map((item) => <label className="list-row" key={item.id}><input type="checkbox" checked={item.done} onChange={(e) => saveTask({ ...task, checklist: task.checklist.map((c) => c.id === item.id ? { ...c, done: e.target.checked } : c) })} /><span className="row-grow list-row-title">{item.text}</span></label>) : <div className="empty" style={{ paddingLeft: 0, textAlign: "left" }}>No checklist items in this sample task.</div>}<h2 className="card-title" style={{ marginTop: 22 }}>Comments</h2>{task.comments.map((c, i) => <div className="notice" key={`${c}-${i}`} style={{ marginTop: 8 }}>{c}</div>)}<form onSubmit={(e) => { e.preventDefault(); if (!comment.trim()) return; saveTask({ ...task, comments: [...task.comments, comment.trim()] }); setComment(""); notify("Comment added to this demo."); }} style={{ display: "flex", gap: 8, marginTop: 12 }}><input className="input" value={comment} onChange={(e) => setComment(e.target.value)} aria-label="Write a comment" placeholder="Add a comment" /><button className="btn btn-primary" type="submit">Comment</button></form></section><section className="card card-pad"><h2 className="card-title">Details</h2><div className="list-row"><span className="row-grow card-meta">Assignee</span><strong className="row-main">{task.assignee}</strong></div><div className="list-row"><span className="row-grow card-meta">Project</span>{project ? <Link className="link-subtle row-main" href={`/admin/projects/${project.id}`}>{project.name}</Link> : <span className="row-main">-</span>}</div>{show && <div className="list-row"><span className="row-grow card-meta">Show</span><Link className="link-subtle row-main" href={`/admin/shows/${show.id}`}>Open show</Link></div>}<div style={{ marginTop: 18 }} className="notice">Demo data only. Changes are saved in this browser.</div></section></div></>;
}

const showListFields = {
  status: "Status",
  type: "Show type",
  duration: "Show duration",
  time: "Show time",
  soundCheckTime: teamFieldLabels.soundCheckTime,
  venue: "Location",
  city: "City",
  fee: "Fee",
} as const;
type ShowListField = keyof typeof showListFields;
const showListFieldKeys = Object.keys(showListFields) as ShowListField[];
const showListStorageKey = "yew-os-show-list-hidden-fields";
const showListPreferenceEvent = "yew-os-show-list-preference";

function readShowListPreferences() {
  try { return window.localStorage.getItem(showListStorageKey) ?? ""; }
  catch { return ""; }
}

function subscribeToShowListPreferences(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(showListPreferenceEvent, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(showListPreferenceEvent, refresh);
  };
}

function saveShowListPreferences(hidden: ShowListField[]) {
  window.localStorage.setItem(showListStorageKey, hidden.join(","));
  window.dispatchEvent(new Event(showListPreferenceEvent));
}

function Shows({ shows, months, query, setQuery, filter, setFilter, month, setMonth }: { shows: Show[]; months: string[]; query: string; setQuery: (s: string) => void; filter: string; setFilter: (s: string) => void; month: string; setMonth: (s: string) => void }) {
  const { state: { options } } = useDemo();
  const storedFields = useSyncExternalStore(subscribeToShowListPreferences, readShowListPreferences, () => "");
  const [sessionFields, setSessionFields] = useState<ShowListField[] | null>(null);
  const savedHidden = storedFields.split(",");
  const hidden = sessionFields ?? showListFieldKeys.filter((field) => savedHidden.includes(field));
  const visible = (field: ShowListField) => !hidden.includes(field);
  const showFee = visible("fee");

  function setHidden(fields: ShowListField[]) {
    try {
      saveShowListPreferences(fields);
      if (sessionFields) setSessionFields(null);
    } catch { setSessionFields(fields); }
  }

  return <>
    <ShowFilters actions={<details className="show-list-columns" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}>
        <summary className="btn btn-small"><Columns3 size={14} aria-hidden="true" /> Columns</summary>
        <div className="show-list-column-options" role="group" aria-label="Show table fields">
          {showListFieldKeys.map((field) => <label key={field}>
            <input type="checkbox" checked={visible(field)} onChange={(event) => {
              setHidden(event.target.checked ? hidden.filter((item) => item !== field) : [...hidden, field]);
            }} />
            {showListFields[field]}
          </label>)}
          <button className="btn btn-quiet btn-small" type="button" onClick={() => setHidden([])} disabled={!hidden.length}>Reset columns</button>
        </div>
      </details>}>
      <ShowSearch value={query} onChange={setQuery} />
      <ShowStatusFilter value={filter} onChange={setFilter} />
      <ShowMonthFilter value={month} onChange={setMonth} months={months} />
    </ShowFilters>
    <ShowListTable count={shows.length} location={visible("venue")} city={visible("city")} fee={showFee}>
      {shows.map((show) => {
        const showType = visible("type") ? show.showType : null;
        const duration = visible("duration") ? show.durationMinutes : null;
        return <ShowListRow key={show.id} href={`/admin/shows/${show.id}`} name={show.name} date={show.date}
          badges={(visible("status") || showType || duration !== null) ? <>
            {visible("status") && <StatusBadge>{show.status}</StatusBadge>}
            {(showType || duration !== null) && <span className="show-type-and-duration">
              {showType && <ShowTypeLabel type={showType} />}
              {duration !== null && <span className="show-title-duration admin-mono">{formatMinutes(duration)}</span>}
            </span>}
          </> : undefined}
          times={<ShowListTimes time={visible("time") ? show.time : undefined}
            soundCheckTime={visible("soundCheckTime") ? show.soundCheckTime : undefined} />}
          location={visible("venue") ? <ShowLocation url={show.venueMapUrl} name={show.venueMapName} fallback={show.venue !== show.venueMapUrl ? show.venue : ""} label="venue" /> : undefined}
          city={visible("city") ? <span className="option-color-label"><ColorSwatch color={optionColor(options, "cities", show.city)} />{show.city || "-"}</span> : undefined} fee={showFee ? money(show.fee) : undefined} />;
      })}
    </ShowListTable>
  </>;
}

function ShowDetail({ show, notify }: { show: Show; notify: (message: string) => void }) {
  const { state, updateShow, deleteShow, connected } = useDemo();
  const [editing, setEditing] = useState(false);
  const [notesEditing, setNotesEditing] = useState(false);
  const [teamDraft, setTeamDraft] = useState<Set<string> | null>(null);
  const members = show.members.map((member) => ({
    member, contact: state.contacts.find((contact) => contact.id === member || contact.name === member),
  }));
  const groups = new Map<string, { member: string; name: string; phone?: string }[]>();
  let unresolvedCount = 0;
  for (const { member } of members) {
    const contact = resolveShowMember(member, state.contacts);
    if (!contact) {
      unresolvedCount++;
      continue;
    }
    for (const role of new Set(contact.roles.length ? contact.roles : ["No position"])) {
      const person = { member, name: contact.name, phone: contact.phone };
      groups.set(role, [...(groups.get(role) ?? []), person]);
    }
  }
  const contactGroups = new Map<string, Contact[]>();
  if (teamDraft) {
    for (const contact of state.contacts) {
      for (const role of new Set(contact.roles.length ? contact.roles : ["No position"])) {
        const people = contactGroups.get(role) ?? [];
        people.push(contact);
        contactGroups.set(role, people);
      }
    }
  }
  function toggleTeamEditor() {
    setTeamDraft(teamDraft ? null : new Set(members.flatMap(({ contact }) => contact ? [contact.id] : [])));
  }

  const statuses = ["To Be Confirmed", "Confirmed", "Completed", "Cancelled"];
  const expenses = calculateFinance(show, state.contacts).costs / 100;
  const paymentStatus = normalizePaymentStatus(show.ledger?.paymentStatus);

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const planning = readShowPlanning(data, state.options.showTypes, show);
    if (hasIncompleteTime(planning, show)) { notify("Enter a valid time range, for example 19:00–20:00."); return; }
    const venueUrl = String(data.get("venueMapUrl")).trim();
    const hotelUrl = String(data.get("hotelMapUrl")).trim();
    if (!await updateShow(show.id, {
      ...planning, name: String(data.get("name")).trim(), date: String(data.get("date")),
      city: String(data.get("city")), notes: String(data.get("notes")).trim(),
      venueMapUrl: venueUrl, venueMapName: String(data.get("venueMapName") ?? "").trim(), hotelMapUrl: hotelUrl, hotelMapName: String(data.get("hotelMapName") ?? "").trim(),
      venue: venueUrl === show.venueMapUrl ? show.venue : venueUrl,
      status: String(data.get("status")) as Show["status"], fee: Number(data.get("fee") || 0), ...(show.ledger ? {} : { expenses: Number(data.get("expenses") || 0) }),
    })) return;
    setEditing(false);
    notify("Show details saved.");
  }

  return <>
    <ShowDetailLayout title={show.name} date={show.date} back="/admin/shows"
      headingAside={<section className="card show-finance-overview" aria-label="สรุปบัญชีโชว์">
        <dl>
          <div className="show-finance-income"><dt>Income</dt><dd>{formatShowBaht(show.fee)}</dd></div>
          <div className="show-finance-expense"><dt>Expense</dt><dd>{formatShowBaht(-expenses)}</dd></div>
          {paymentStatus && <div>
            <dt>สถานะการชำระเงิน</dt><dd data-payment-status={paymentStatus}>{paymentStatus}</dd>
          </div>}
        </dl>
        <Link className="btn btn-quiet admin-icon" href={`/admin/shows/${show.id}/finance`}
          aria-label="แก้ไขบัญชีโชว์" title="แก้ไขบัญชีโชว์"><Calculator size={17} aria-hidden /></Link>
      </section>}
      edit={<div className="toolbar-left">
        <button className="btn btn-quiet admin-icon" type="button" aria-label="Edit show" title="Edit show" onClick={() => setEditing(true)}><Pencil size={17} aria-hidden /></button>
        <DeleteRecordAction kind="show" name={show.name}
          message={connected ? "The show and its images will be removed. Calendar removal will be queued." : "The show and its images will be removed. Linked tasks are kept."}
          href="/admin/shows" remove={() => deleteShow(show)} />
      </div>}
      badges={<>
        <div className="show-status-control">
          <select aria-label="Show status" className="select show-status" data-status={show.status} value={show.status} onChange={async (event) => {
            if (!await updateShow(show.id, { status: event.target.value as Show["status"] })) return;
            notify("Show status updated.");
          }}>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
          <ChevronDown aria-hidden="true" size={13} />
        </div>
        {(show.showType || show.durationMinutes !== null) && <span className="show-type-and-duration">
          {show.showType && <ShowTypeLabel type={show.showType} />}
          {show.durationMinutes !== null && <span className="show-title-duration admin-mono">{formatMinutes(show.durationMinutes)}</span>}
        </span>}
        <span className="show-city option-color-label"><ColorSwatch color={optionColor(state.options, "cities", show.city)} />{show.city || "-"}</span>
      </>}
      schedule={<>
            <div><dt>Show time</dt><dd>{show.time ? show.time.replace("-", "–") : <span className="show-unset">-</span>}</dd></div>
            <div><dt>{teamFieldLabels.soundCheckTime}</dt><dd>{show.soundCheckTime ? show.soundCheckTime.replace("-", "–") : <span className="show-unset">-</span>}</dd></div>
      </>}
      locations={<>
            <div><dt>Venue location</dt><dd><ShowLocation url={show.venueMapUrl} name={show.venueMapName} fallback={show.venue !== show.venueMapUrl ? show.venue : ""} label="venue" /></dd></div>
            <div><dt>Hotel location</dt><dd><ShowLocation url={show.hotelMapUrl} name={show.hotelMapName} label="hotel" /></dd></div>
      </>}
      setlist={<ShowSetlist show={show} notify={notify} />}>
      <ShowNotes>
          {notesEditing ? <form className="song-editor" onSubmit={async (event) => {
            event.preventDefault();
            if (!await updateShow(show.id, { notes: String(new FormData(event.currentTarget).get("notes")).trim() })) return;
            setNotesEditing(false);
            notify("Show notes saved.");
          }}>
            <textarea aria-label="Show notes" name="notes" className="textarea" defaultValue={show.notes} autoFocus />
            <div className="toolbar-left">
              <button className="btn btn-primary btn-small">Save notes</button>
              <button className="btn btn-small" type="button" onClick={() => setNotesEditing(false)}>Cancel</button>
            </div>
          </form> : <button className="show-note-surface" type="button" aria-label="Edit show notes"
            onDoubleClick={() => setNotesEditing(true)}
            onClick={(event) => {
              const pointer = "pointerType" in event.nativeEvent ? event.nativeEvent.pointerType : undefined;
              if (event.detail === 0 || pointer === "touch" || pointer === "pen" || (!pointer && window.matchMedia("(pointer: coarse)").matches)) {
                setNotesEditing(true);
              }
            }}>
            <span className={show.notes ? "show-description-text" : "show-note-hint"}>{show.notes || <><span className="show-note-desktop">Double-click to add notes</span><span className="show-note-touch">Tap to add notes</span></>}</span>
          </button>}
      </ShowNotes>
      <ShowRoster actions={<button className="btn btn-small" type="button" aria-expanded={teamDraft !== null} onClick={toggleTeamEditor}><UserPlus size={14} /> {teamDraft ? "Cancel" : "Edit team"}</button>}>
          {!teamDraft && <div className="show-team-groups">
            {[...groups].map(([role, people]) => <RosterGroup key={role} role={role} color={positionColor(role, state.options)}>
              <ul>{people.map((person) => <li key={person.member}><RosterPerson name={person.name} phone={person.phone} /></li>)}</ul>
            </RosterGroup>)}
            {!groups.size && !unresolvedCount && <span className="card-meta">No team members selected</span>}
            {unresolvedCount > 0 && <p className="card-meta">{unresolvedCount} team assignments need their original contacts. <Link className="link-subtle" href="/admin/access#legacy-contacts">Import contacts</Link></p>}
          </div>}
          {teamDraft && <form className="team-picker" onSubmit={async (event) => {
            event.preventDefault();
            if (!await updateShow(show.id, { members: [...teamDraft, ...members.filter(({ contact }) => !contact).map(({ member }) => member)] })) return;
            setTeamDraft(null);
            notify("Show team updated.");
          }}>
            <div className="show-team-options">
              {[...contactGroups].map(([role, contacts]) => <fieldset className="show-team-group" key={role}>
                <legend className="position-tag" style={{ backgroundColor: positionColor(role, state.options) }}>{role}</legend>
                {contacts.map((contact) => <label className="show-team-contact" key={contact.id}>
                  <input type="checkbox" checked={teamDraft.has(contact.id)} onChange={(event) => {
                    const selected = event.target.checked;
                    setTeamDraft((current) => {
                      if (!current) return current;
                      const draft = new Set(current);
                      if (selected) draft.add(contact.id);
                      else draft.delete(contact.id);
                      return draft;
                    });
                  }} />
                  {contact.name}
                </label>)}
              </fieldset>)}
            </div>
            <button className="btn btn-primary btn-small" type="submit">Save team</button>
          </form>}
      </ShowRoster>
      <ShowAlbum show={show} />
    </ShowDetailLayout>
    {editing && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="edit-show-title" className="modal show-modal">
      <div className="modal-head"><h2 id="edit-show-title" className="modal-title">Edit show</h2><button type="button" className="btn icon-btn" onClick={() => setEditing(false)} aria-label="Close edit show">×</button></div>
      <form onSubmit={saveDetails}><div className="form-grid">
        <ShowFormFields show={show} options={state.options} />
      </div><div className="form-actions"><button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button><button type="submit" className="btn btn-primary">Save show</button></div></form>
    </section></div>}
  </>;
}

function ShowFormFields({ show, options }: { show?: Show; options: WorkspaceOptions }) {
  const { state } = useDemo();
  const cities = show?.city && !options.cities.includes(show.city) ? [...options.cities, show.city] : options.cities;
  return <>
    <h3 className="show-form-heading field-full">Show information</h3>
    <Field label="Show name" name="name" required defaultValue={show?.name} placeholder="e.g. Live at..." />
    <Field label="Date" name="date" type="date" required defaultValue={show?.date} />
    <Field label="Status" name="status" as="select" options={["To Be Confirmed", "Confirmed", "Completed", "Cancelled"]} defaultValue={show?.status} />
    <Field label="City" name="city" as="select" required options={cities} defaultValue={show?.city || (cities.includes("Bangkok") ? "Bangkok" : cities[0])} />
    <ShowPlanningFields show={show} types={options.showTypes} durations={options.showDurations} section="information" />
    <h3 className="show-form-heading show-form-divider field-full">Show details</h3>
    <ShowPlanningFields show={show} types={options.showTypes} section="details" />
    <div className="show-location-pair field-full">
      <Field label="Venue location Map URL" name="venueMapUrl" type="url" defaultValue={show?.venueMapUrl} placeholder="Google Maps URL" />
      <Field label="Venue name (optional)" name="venueMapName" placeholder="Custom name" defaultValue={show?.venueMapName === show?.venueMapUrl ? "" : show?.venueMapName} />
    </div>
    <div className="show-location-pair field-full">
      <Field label="Hotel location Map URL" name="hotelMapUrl" type="url" defaultValue={show?.hotelMapUrl} placeholder="Google Maps URL" />
      <Field label="Hotel name (optional)" name="hotelMapName" placeholder="Custom name" defaultValue={show?.hotelMapName === show?.hotelMapUrl ? "" : show?.hotelMapName} />
    </div>
    <Field label="Notes" name="notes" as="textarea" defaultValue={show?.notes} full />
    <Field label="Performance fee (THB)" name="fee" type="number" min="0" step="0.01" defaultValue={String(show?.fee ?? 0)} />
    {show?.ledger ? <label>Show expenses before artist split (THB)<output className="input">{formatShowBaht(calculateFinance(show, state.contacts).costs / 100)}</output></label> : <Field label="Show expenses (THB)" name="expenses" type="number" min="0" step="0.01" defaultValue={String(show?.expenses ?? 0)} />}
  </>;
}

function Merch({ products, query, setQuery, category, setCategory }: { products: Product[]; query: string; setQuery: (s: string) => void; category: string; setCategory: (s: string) => void }) {
  const categories = ["All", ...new Set(products.map((p) => p.category))];
  return <><div className="toolbar"><div className="toolbar-left"><SearchField value={query} onChange={setQuery} label="Search products" /><select className="select filter-select" aria-label="Filter category" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((x) => <option key={x}>{x}</option>)}</select></div><Link className="btn btn-small" href="/store"><Store size={13} /> Open storefront</Link></div><div className="card"><div className="table-wrap"><table className="table"><thead><tr><th>Product</th><th>Category</th><th>Variants</th><th>From</th><th>Stock</th><th>Store status</th></tr></thead><tbody>{products.map((p) => <tr key={p.id}><td><Link href={`/admin/merch/${p.id}`} className="link-subtle"><strong>{p.name}</strong></Link></td><td>{p.category}</td><td>{p.variants.length}</td><td>{money(Math.min(...p.variants.map((v) => v.price)))}</td><td>{p.variants.reduce((sum, v) => sum + v.stock, 0)}</td><td><StatusBadge>{p.status}</StatusBadge></td></tr>)}</tbody></table></div>{products.length === 0 && <div className="empty">No products match your search.</div>}</div></>;
}
function ProductDetail({ product, notify }: { product: Product; notify: (s: string) => void }) { const { saveProduct } = useDemo(); return <><Link className="btn btn-quiet btn-small" href="/admin/merch"><ArrowLeft size={13} /> Merch</Link><PageHeading title={product.name} subtitle={product.description} action={<button className="btn" onClick={() => { saveProduct({ ...product, status: product.status === "Published" ? "Draft" : "Published" }); notify(product.status === "Published" ? "Product moved to draft." : "Product published in the demo store."); }}><Store size={13} /> {product.status === "Published" ? "Unpublish" : "Publish"}</button>} /><div className="two-col"><section className="card"><div className="product-image" style={{ height: 250 }}>{product.image}</div><div className="card-pad"><div className="toolbar"><span className="card-title">{product.category}</span><StatusBadge>{product.status}</StatusBadge></div><Link className="btn btn-small" href={`/store/products/${product.slug}`}><ExternalLink size={12} /> View in store</Link></div></section><section className="card"><div className="section-head"><h2 className="card-title">Variants & stock</h2><Link className="btn btn-small" href="/admin/inventory">Manage inventory</Link></div><div className="table-wrap"><table className="table"><thead><tr><th>SKU</th><th>Size</th><th>Color</th><th>Price</th><th>Stock</th></tr></thead><tbody>{product.variants.map((v) => <tr key={v.id}><td><strong>{v.sku}</strong></td><td>{v.size}</td><td>{v.color}</td><td>{money(v.price)}</td><td>{v.stock}</td></tr>)}</tbody></table></div></section></div></>; }

function Orders({ orders, query, setQuery, filter, setFilter }: { orders: DemoStateOrder[]; query: string; setQuery: (s: string) => void; filter: string; setFilter: (s: string) => void }) { return <><div className="toolbar"><div className="toolbar-left"><SearchField value={query} onChange={setQuery} label="Search orders" /><select className="select filter-select" aria-label="Filter order status" value={filter} onChange={(e) => setFilter(e.target.value)}>{["All", ...orderStatuses].map((s) => <option key={s}>{s}</option>)}</select></div><span className="card-meta">{orders.length} orders</span></div><div className="card"><div className="table-wrap"><table className="table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td><Link className="link-subtle" href={`/admin/orders/${o.id}`}><strong>{o.number}</strong></Link></td><td>{o.customer}<div className="row-sub">{o.email}</div></td><td>{new Date(o.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</td><td>{o.items.reduce((sum, item) => sum + item.quantity, 0)}</td><td>{money(o.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</td><td><StatusBadge>{o.status}</StatusBadge></td></tr>)}</tbody></table></div>{orders.length === 0 && <div className="empty">No orders match those filters.</div>}</div></>; }
type DemoStateOrder = ReturnType<typeof useDemo>["state"]["orders"][number];
function OrderDetail({ order, notify }: { order: DemoStateOrder; notify: (s: string) => void }) { const { setOrderStatus, updateOrder } = useDemo(); const [tracking, setTracking] = useState(order.trackingNumber ?? ""); const total = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0); return <><Link className="btn btn-quiet btn-small" href="/admin/orders"><ArrowLeft size={13} /> Orders</Link><PageHeading title={order.number} subtitle={`Placed ${new Date(order.createdAt).toLocaleString("en-GB")}`} action={<select className="select filter-select" aria-label="Order status" value={order.status} onChange={(e) => { setOrderStatus(order.id, e.target.value as OrderStatus); notify("Order status updated."); }}>{orderStatuses.map((s) => <option key={s}>{s}</option>)}</select>} /><div className="two-col"><section className="card"><div className="section-head"><h2 className="card-title">Items</h2><StatusBadge>{order.status}</StatusBadge></div><div className="table-wrap"><table className="table"><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead><tbody>{order.items.map((item, i) => <tr key={`${item.variantId}-${i}`}><td><strong>{item.productName}</strong><div className="row-sub">{item.size} · {item.color}</div></td><td>{item.sku}</td><td>{item.quantity}</td><td>{money(item.price)}</td><td>{money(item.quantity * item.price)}</td></tr>)}</tbody></table></div><div className="summary-row total" style={{ padding: 16 }}><span>Demo total · shipping not included</span><span>{money(total)}</span></div></section><section className="card card-pad"><h2 className="card-title">Customer & fulfillment</h2><div className="list-row"><span className="row-grow"><span className="list-row-title">{order.customer}</span><span className="list-row-meta">{order.email} · {order.phone}</span></span></div><div className="notice" style={{ marginTop: 10 }}>{order.address}</div><h3 className="card-title" style={{ marginTop: 19 }}>Payment review</h3><div className="notice" style={{ marginTop: 9 }}>{order.paymentNote ?? "No payment note in this sample order."}</div><button className="btn" style={{ marginTop: 10 }} disabled={order.status === "Payment Verified" || order.status === "Processing" || order.status === "Shipped" || order.status === "Completed"} onClick={() => { setOrderStatus(order.id, "Payment Verified"); notify("Payment marked verified in demo."); }}><Check size={13} /> Mark payment verified</button><h3 className="card-title" style={{ marginTop: 20 }}>Shipping</h3><form onSubmit={(e) => { e.preventDefault(); updateOrder(order.id, { trackingNumber: tracking }); notify("Tracking number saved in demo."); }} style={{ display: "flex", gap: 7, marginTop: 9 }}><input className="input" aria-label="Tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Tracking number" /><button className="btn btn-primary" type="submit"><Truck size={13} /> Save</button></form>{order.trackingNumber && <div className="card-meta" style={{ marginTop: 8 }}>Tracking: {order.trackingNumber}</div>}</section></div></>; }

function Inventory({ onAdjust }: { onAdjust: () => void }) { const { state } = useDemo(); const variants = state.products.flatMap((p) => p.variants.map((v) => ({ p, v }))); return <><div className="notice notice-dark" style={{ marginBottom: 14 }}>Demo inventory only. Adjustments create an auditable movement in this browser; checkout is not connected to stock.</div><div className="card"><div className="section-head"><h2 className="card-title">Variant stock</h2><span className="card-meta">{variants.length} variants</span></div><div className="table-wrap"><table className="table"><thead><tr><th>Product</th><th>SKU</th><th>Options</th><th>Available</th><th>Stock signal</th></tr></thead><tbody>{variants.map(({ p, v }) => <tr key={v.id}><td><strong>{p.name}</strong></td><td>{v.sku}</td><td>{v.size} · {v.color}</td><td><strong>{v.stock}</strong></td><td>{v.stock <= 8 ? <StatusBadge>Low stock</StatusBadge> : <StatusBadge>In stock</StatusBadge>}</td></tr>)}</tbody></table></div></div><div className="card" style={{ marginTop: 14 }}><div className="section-head"><h2 className="card-title">Recent stock movements</h2><button className="btn btn-small btn-primary" onClick={onAdjust}><Plus size={12} /> Adjust stock</button></div><div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Product</th><th>SKU</th><th>Change</th><th>Reason</th></tr></thead><tbody>{state.movements.slice(0, 10).map((m) => <tr key={m.id}><td>{new Date(m.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</td><td><strong>{m.productName}</strong></td><td>{m.sku}</td><td>{m.delta > 0 ? `+${m.delta}` : m.delta}</td><td>{m.reason}</td></tr>)}</tbody></table></div></div></>; }

function Contacts({ notify }: { notify: (message: string) => void }) {
  const { state, saveContact, deleteContact, connected } = useDemo();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const positionRanks = new Map(state.options.positions.map((position, index) => [position, index]));
  const positionCollator = new Intl.Collator(["th", "en"], { sensitivity: "base" });
  const comparePositions = (left: string, right: string) =>
    (positionRanks.get(left) ?? Infinity) - (positionRanks.get(right) ?? Infinity) || positionCollator.compare(left, right);
  const term = query.trim().toLowerCase();
  const contacts = state.contacts
    .filter(({ name, phone, roles }) => `${name} ${phone} ${roles.join(" ")}`.toLowerCase().includes(term))
    .map((contact) => ({ ...contact, orderedRoles: [...contact.roles].sort(comparePositions) }))
    .sort((left, right) => {
      const a = left.orderedRoles[0];
      const b = right.orderedRoles[0];
      return (a && b ? comparePositions(a, b) : Number(!a) - Number(!b)) ||
        positionCollator.compare(left.name, right.name);
    });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const contact: Contact = {
      id: editing && editing !== "new" ? editing.id : id(),
      name: String(data.get("name")).trim(),
      phone: String(data.get("phone")).replace(/\D/g, "").slice(0, 10),
      roles: data.getAll("roles").map(String),
      bankName: String(data.get("bankName")).trim(),
      accountName: String(data.get("accountName")).trim(),
      accountNumber: String(data.get("accountNumber")).replace(/\D/g, "").slice(0, 10),
    };
    if (!await saveContact(contact)) return;
    setEditing(null);
    notify("Contact saved.");
  }

  async function removeContact(contact: Contact) {
    if (deleting || !window.confirm(`Delete ${contact.name}? This removes their contact details and takes them off show teams and the default team.`)) return;
    setDeleting(contact.id);
    try {
      if (await deleteContact(contact.id)) notify("Contact deleted.");
    } finally {
      setDeleting(null);
    }
  }

  return <>
    <div className="toolbar">
      <SearchField value={query} onChange={setQuery} label="Search contacts" />
      <button className="btn btn-primary" onClick={() => setEditing("new")}><Plus size={13} /> New contact</button>
    </div>
    <div className="card">
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>Position tags</th><th>Bank details · Admin</th><th aria-label="Actions" /></tr></thead>
          <tbody>{contacts.map((contact) => <tr key={contact.id}>
            <td><strong>{contact.name}</strong></td>
            <td><a href={`tel:${formatPhone(contact.phone)}`}>{formatPhone(contact.phone) || "—"}</a></td>
            <td><div className="tag-list">{contact.orderedRoles.map((role) => <span className="position-tag" style={{ backgroundColor: positionColor(role, state.options) }} key={role}>{role}</span>)}</div></td>
            <td>{contact.bankName ? <span className="option-color-label"><ColorSwatch color={optionColor(state.options, "banks", contact.bankName)} />{contact.bankName} · {contact.accountName} · {formatAccount(contact.accountNumber)}</span> : "—"}</td>
            <td><div className="option-actions">
              <button type="button" className="btn btn-small" disabled={Boolean(deleting)} onClick={() => setEditing(contact)}>Edit</button>
              <button type="button" className="btn btn-quiet admin-icon" disabled={Boolean(deleting)} aria-label={`Delete ${contact.name}`}
                title={`Delete ${contact.name}`} onClick={() => void removeContact(contact)}><Trash2 size={15} aria-hidden="true" /></button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>
      {!contacts.length && <div className="empty">No contacts match this search.</div>}
    </div>
    {!connected && <div className="notice" style={{ marginTop: 12 }}>Bank information is shown only in this Admin demo view. Browser storage is local to this device; real access control requires authenticated backend roles.</div> }
    {editing && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="contact-dialog-title"><div className="modal-head"><h2 id="contact-dialog-title" className="modal-title">{editing === "new" ? "New contact" : "Edit contact"}</h2><button className="btn icon-btn" onClick={() => setEditing(null)} aria-label="Close contact form">×</button></div><form onSubmit={submit}><div className="form-grid"><Field label="Name" name="name" required defaultValue={editing === "new" ? "" : editing.name} /><Field label="Phone (10 digits)" name="phone" type="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" onInput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 10); }} required defaultValue={editing === "new" ? "" : editing.phone} /><div className="field field-full"><label>Position tags</label><div className="tag-options">{state.options.positions.map((position) => <label key={position}><input type="checkbox" name="roles" value={position} defaultChecked={editing !== "new" && editing.roles.includes(position)} /> <span className="position-tag" style={{ backgroundColor: positionColor(position, state.options) }}>{position}</span></label>)}</div></div><div className="field field-full"><strong>Bank account · Admin only</strong></div><Field label="Bank" name="bankName" as="select" options={state.options.banks} defaultValue={editing === "new" ? state.options.banks[0] : editing.bankName} /><Field label="Account name" name="accountName" defaultValue={editing === "new" ? "" : editing.accountName} /><Field label="Account number (10 digits)" name="accountNumber" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" onInput={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 10); }} defaultValue={editing === "new" ? "" : editing.accountNumber} /></div><div className="form-actions"><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" type="submit">Save contact</button></div></form></section></div>}
  </>;
}

function Resources({ kind }: { kind: string }) {
  const { state, saveResource } = useDemo(); const section = kind === "technical-rider" ? "Technical Rider" : kind === "stage-plot" ? "Stage Plot" : "Year Plan"; const [editing, setEditing] = useState<Resource | "new" | null>(null);
  const resources = state.resources.filter((resource) => resource.section === section);
  const submit = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); const old = editing !== "new" ? editing : null; saveResource({ id: old?.id ?? id(), section, name: String(data.get("name")).trim(), url: String(data.get("url")).trim(), notes: String(data.get("notes")).trim() }); setEditing(null); };
  return <><div className="resource-tabs">{["year-plan", "technical-rider", "stage-plot"].map((slug) => <Link key={slug} className={`btn btn-small ${kind === slug ? "btn-primary" : ""}`} href={`/admin/resources/${slug}`}>{slug.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")}</Link>)}</div><div className="card"><div className="section-head"><h2 className="card-title">{section}</h2><button className="btn btn-primary btn-small" onClick={() => setEditing("new")}><Plus size={12} /> Add link</button></div>{resources.map((resource) => <div className="list-row" key={resource.id}><span className="row-grow"><span className="list-row-title">{resource.name}</span><span className="list-row-meta">{resource.notes}</span><a className="resource-url" href={resource.url} target="_blank" rel="noreferrer">{resource.url}</a></span><button className="btn btn-small" onClick={() => setEditing(resource)}>Edit</button><ExternalLink size={13} /></div>)}{!resources.length && <div className="empty">No links added yet.</div>}</div><div className="notice" style={{ marginTop: 12 }}>Links can point to Dropbox, Google Drive, Google Docs, or other services. No files are uploaded by this demo.</div>{editing && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="resource-title"><div className="modal-head"><h2 id="resource-title" className="modal-title">{editing === "new" ? `Add ${section} link` : `Edit ${section} link`}</h2><button className="btn icon-btn" onClick={() => setEditing(null)} aria-label="Close resource form">×</button></div><form onSubmit={submit}><div className="form-grid"><Field label="Name" name="name" required defaultValue={editing === "new" ? "" : editing.name} /><Field label="URL" name="url" type="url" required placeholder="https://" full defaultValue={editing === "new" ? "" : editing.url} /><Field label="Notes" name="notes" full defaultValue={editing === "new" ? "" : editing.notes} /></div><div className="form-actions"><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" type="submit">Save link</button></div></form></section></div>}</>;
}

function SettingsPage({ onReset, notify }: { onReset: () => Promise<void>; notify: (s: string) => void }) {
  const { state: { options }, saveOptions, connected } = useDemo();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [draftColors, setDraftColors] = useState<Record<string, string | undefined>>({});
  const groups = [["cities", "Cities", "City"], ["positions", "Positions", "Position"], ["banks", "Banks", "Bank"]] as const;
  type Group = (typeof groups)[number][0];

  function addOption(key: Group) {
    const value = (drafts[key] ?? "").trim();
    if (!value || options[key].some((item) => item.toLowerCase() === value.toLowerCase())) return;
    saveOptions(withOptionColor({ ...options, [key]: [...options[key], value] }, key, value, draftColors[key]));
    setDrafts((current) => ({ ...current, [key]: "" }));
    setDraftColors((current) => ({ ...current, [key]: undefined }));
  }

  function removeOption(key: Group, value: string) {
    if (options[key].length <= 1) return;
    saveOptions(withOptionColor({ ...options, [key]: options[key].filter((item) => item !== value) }, key, value));
  }

  return <ShowSettings notify={notify} workspace={<div className="workspace-settings" role="group" aria-labelledby="workspace-settings-title">
    <h2 className="admin-settings-title" id="workspace-settings-title">Workspace</h2>
    <section className="card card-pad">
      <h3 className="card-title">YEW team</h3>
      <div className="list-row"><span className="row-grow card-meta">Timezone</span><strong className="row-main">Asia/Bangkok</strong></div>
      <div className="list-row"><span className="row-grow card-meta">Language</span><strong className="row-main">English</strong></div>
    </section>
    <div className="settings-options-grid">
      {groups.map(([key, label, singular]) => <SettingsDisclosure key={key} title={label} summary={options[key].slice(0, 3).join(", ")}>
        <div className="settings-option-list">
          {options[key].map((value) => {
            const color = key === "positions" ? positionColor(value, options) : optionColor(options, key, value);
            return <EditableSettingOption key={value} label={value} value={value} onSave={(name) => {
              if (name === value) return;
              if (options[key].some((item) => item !== value && item.toLowerCase() === name.toLowerCase())) return "That name already exists.";
              const renamed = { ...options, [key]: options[key].map((item) => item === value ? name : item) };
              saveOptions(moveOptionColor(renamed, key, value, name), { group: key, from: value, to: name });
            }} actions={<>
              <OptionColorPicker label={value} value={color} onChange={(color) => saveOptions(withOptionColor(options, key, value, color))} />
              <button type="button" className="btn btn-small" aria-label={`Remove ${value}`} onClick={() => removeOption(key, value)}>Remove</button>
            </>}>
              {key === "positions" ? <span className="position-tag" style={{ backgroundColor: color }}>{value}</span> : <span>{value}</span>}
            </EditableSettingOption>;
          })}
        </div>
        <form className="settings-add-option" onSubmit={(event) => { event.preventDefault(); addOption(key); }}>
          <input className="input" aria-label={`Add ${singular}`} value={drafts[key] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))} placeholder={`New ${singular.toLowerCase()}`} />
          <OptionColorPicker label={`new ${singular.toLowerCase()}`} value={draftColors[key]} onChange={(color) => setDraftColors((current) => ({ ...current, [key]: color }))} />
          <button className="btn btn-primary btn-small"><Plus size={12} /> Add</button>
        </form>
      </SettingsDisclosure>)}
    </div>
    {!connected && <section className="card card-pad">
      <h2 className="card-title">Demo data</h2>
      <p className="page-subtitle">Your edits are stored in this browser only. Reset returns the workspace to its original sample data.</p>
      <button className="btn" style={{ marginTop: 16 }} onClick={() => {
        if (window.confirm("Reset all local demo changes?")) void onReset().then(() => notify("Demo data restored.")).catch(() => notify("Demo data reset, but saved show images could not be cleared."));
      }}><RotateCcw size={13} /> Reset demo data</button>
    </section>}
  </div>} />;
}

function SearchField({ value, onChange, label }: { value: string; onChange: (s: string) => void; label: string }) {
  return <label className="input admin-search"><Search size={15} aria-hidden="true" /><input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} placeholder={label} /></label>;
}

function CreateDialog({ error, kind, projects, shows, products, options, onClose, onSubmit }: { error: string; kind: string; projects: Project[]; shows: Show[]; products: Product[]; options: WorkspaceOptions; onClose: () => void; onSubmit: (e: FormEvent<HTMLFormElement>) => void }) {
  const title = ({ project: "New project", task: "New task", show: "New show", product: "New product", adjust: "Adjust stock" } as Record<string, string>)[kind] ?? "New item";
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-labelledby="dialog-title" className={kind === "show" ? "modal show-modal" : "modal"}><div className="modal-head"><div><h2 id="dialog-title" className="modal-title">{title}</h2><div className="card-meta" style={{ marginTop: 5 }}>Saved to this browser demo</div></div><button className="btn icon-btn" onClick={onClose} aria-label="Close dialog">×</button></div><form onSubmit={onSubmit}><div className="form-grid">
    {kind === "project" && <><Field label="Project name" name="name" required placeholder="e.g. New release" /><Field label="Due date" name="dueDate" type="date" required /><Field label="Status" name="status" as="select" options={["Planning", "In Progress", "On Hold", "Completed"]} /><Field label="Description" name="description" placeholder="What is this project about?" /></>}
    {kind === "task" && <><Field label="Task name" name="title" required placeholder="e.g. Confirm rehearsal time" /><Field label="Due date" name="dueDate" type="date" required /><Field label="Project" name="projectId" as="select" options={[...projects.map((p) => ({ label: p.name, value: p.id })), { label: "No project", value: "" }]} /><Field label="Show (optional)" name="showId" as="select" options={[{ label: "No show", value: "" }, ...shows.map((s) => ({ label: s.name, value: s.id }))]} /><Field label="Assignee" name="assignee" as="select" options={["Dan", "Pee", "Thiw", "Tsup"]} /><Field label="Priority" name="priority" as="select" options={["Low", "Medium", "High", "Urgent"]} /><Field label="Status" name="status" as="select" options={taskStatuses} /></>}
    {kind === "show" && <>{error && <p className="field-full" role="alert">{error}</p>}<ShowFormFields options={options} /></>}
    {kind === "product" && <><Field label="Product name" name="name" required placeholder="e.g. YEW Tour Tee" /><Field label="Category" name="category" as="select" options={["Apparel", "Accessories", "Music"]} /><Field label="SKU" name="sku" required placeholder="YEW-ITEM-001" /><Field label="Price (THB)" name="price" type="number" min="1" required /><Field label="Cost (THB)" name="cost" type="number" min="0" defaultValue="0" /><Field label="Initial stock" name="stock" type="number" min="0" defaultValue="0" /><Field label="Size" name="size" placeholder="One size" /><Field label="Color" name="color" placeholder="Black" /><Field label="Description" name="description" placeholder="Product details" /><Field label="Store status" name="status" as="select" options={["Draft", "Published"]} /></>}
    {kind === "adjust" && <><Field label="Product variant" name="variantId" as="select" required options={products.flatMap((p) => p.variants.map((v) => ({ label: `${p.name} · ${v.size} · ${v.sku} (${v.stock} available)`, value: v.id })))} /><Field label="Change (+ / − units)" name="delta" type="number" step="1" required placeholder="e.g. 5 or -2" /><Field label="Reason" name="reason" required placeholder="e.g. Count correction" /></>}
  </div>{kind === "adjust" && <div className="notice" style={{ marginTop: 12 }}>A negative adjustment is blocked if it would make stock go below zero.</div>}<div className="form-actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary">{kind === "adjust" ? "Record adjustment" : `Create ${kind}`}</button></div></form></section></div>;
}

function Field({ label, name, type = "text", required, placeholder, as, options = [], min, step, defaultValue, full, inputMode, maxLength, pattern, onInput }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; as?: "select" | "textarea"; options?: (string | { label: string; value: string })[]; min?: string; step?: string; defaultValue?: string; full?: boolean; inputMode?: "numeric"; maxLength?: number; pattern?: string; onInput?: (event: React.FormEvent<HTMLInputElement>) => void }) { return <div className={`field ${full ? "field-full" : ""}`}><label htmlFor={name}>{label}</label>{as === "select" ? <select id={name} name={name} className="select" required={required} defaultValue={defaultValue}>{options.map((option) => { const value = typeof option === "string" ? option : option.value; const text = typeof option === "string" ? option : option.label; return <option key={value} value={value}>{text}</option>; })}</select> : as === "textarea" ? <textarea id={name} name={name} className="textarea" required={required} placeholder={placeholder} defaultValue={defaultValue} /> : <input id={name} name={name} type={type} className="input" required={required} placeholder={placeholder} min={min} step={step} defaultValue={defaultValue} inputMode={inputMode} maxLength={maxLength} pattern={pattern} onInput={onInput} />}</div>; }
