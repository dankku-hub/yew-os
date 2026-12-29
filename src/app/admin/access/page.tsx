import { SyncShowImages } from "./sync-show-images";
import Link from "next/link";
import { Suspense } from "react";
import { AdminFrame } from "@/components/admin-frame";
import { database, ownerEmail, requireWorkspaceIdentity, type Role } from "@/features/workspace/access";
import { CalendarSettings } from "./calendar-settings";
import { teamFieldLabels, teamFields } from "@/features/workspace/fields";
import { loadTeamFields } from "@/features/workspace/shows";
import { retryCalendar, saveAccess, saveVisibility } from "./actions";
import { LegacyImport } from "./legacy-import";

type User = { email: string; role: Role; enabled: boolean };
type JobSummary = { show_id: string; pending: boolean; attempts: number; last_error: string | null;
  workspace_shows: { details: { name: string } } };

async function AccessForm({ searchParams }: { searchParams: Promise<{ error?: string; calendar?: string }> }) {
  const admin = await requireWorkspaceIdentity("admin");
  const db = database();
  const [users, selected, jobs, { error, calendar }] = await Promise.all([
    db.from("workspace_access").select("email,role,enabled").order("email").returns<User[]>(),
    loadTeamFields(db),
    db.from("workspace_calendar_jobs").select("show_id,pending,attempts,last_error,workspace_shows(details)")
      .order("pending", { ascending: false }).order("last_error", { ascending: true, nullsFirst: false })
      .order("show_id").limit(100).returns<JobSummary[]>(),
    searchParams,
  ]);
  if (users.error || jobs.error) throw new Error("Could not load workspace settings");

  return <AdminFrame connected><main className="content">
    <h1 className="page-title">Workspace access</h1>
    {error && <p role="alert">{error === "access" ? "Enter a valid email other than the workspace owner's." : "The change could not be saved."}</p>}
    <div className="two-col">
      <section className="card card-pad">
        <h2>Google accounts</h2>
        <form action={saveAccess} className="toolbar-left">
          <label>Google email <input name="email" type="email" className="input" required /></label>
          <label>Role <select name="role" className="select"><option value="team">Team</option><option value="admin">Admin</option></select></label>
          <label><input type="checkbox" defaultChecked name="enabled" /> Enabled</label>
          <button className="btn btn-primary">Save account</button>
        </form>
        {users.data.map((user) => user.email === ownerEmail() ? <p key={user.email}>{user.email} · Owner</p> :
          <form action={saveAccess} className="toolbar-left" key={`${user.email}:${user.enabled}:${user.role}`}>
            <input type="hidden" name="email" value={user.email} />
            <span>{user.email}</span>
            <select aria-label={`Role for ${user.email}`} name="role" className="select" defaultValue={user.role}>
              <option value="team">Team</option><option value="admin">Admin</option>
            </select>
            <label><input type="checkbox" name="enabled" defaultChecked={user.enabled} /> Enabled</label>
            <button className="btn">Update</button>
          </form>)}
      </section>
      <section className="card card-pad" id="team-visibility">
        <h2>ข้อมูลที่ทีมมองเห็น</h2>
        <form action={saveVisibility} key={selected.join(",")}>
          {teamFields.map((field) => <div key={field}><label>
            <input type="checkbox" name="fields" value={field} defaultChecked={selected.includes(field)} /> {teamFieldLabels[field]}
          </label></div>)}
          <button className="btn btn-primary">Save visibility</button>
          <Link className="btn" href="/team/shows" prefetch={false}>View Team page</Link>
        </form>
        <SyncShowImages />
      </section>
    </div>
    <section className="card card-pad" id="google-calendar">
      <h2>Google Calendar</h2>
      <CalendarSettings adminId={admin.id} status={calendar} />
      {jobs.data.length === 100 && <p>Showing the first 100 jobs, with pending jobs first.</p>}
      {!jobs.data.length && <p>No shows queued.</p>}
      {jobs.data.map((job) => <form action={retryCalendar} className="toolbar-left" key={job.show_id}>
        <input type="hidden" name="id" value={job.show_id} />
        <strong>{job.workspace_shows.details.name}</strong>
        <span>{job.last_error ? `${job.attempts >= 8 ? "Failed" : "Retry scheduled"} · ${job.last_error}`
          : job.pending ? "Queued" : "Up to date"}</span>
        {job.last_error && <button className="btn">Retry</button>}
      </form>)}
    </section>
    <LegacyImport />
  </main></AdminFrame>;
}

export default function WorkspaceAccess(props: { searchParams: Promise<{ error?: string; calendar?: string }> }) {
  return <Suspense fallback={<main className="content">Loading workspace settings…</main>}><AccessForm {...props} /></Suspense>;
}
