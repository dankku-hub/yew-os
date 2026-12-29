import { teamFieldLabels } from "@/features/workspace/fields";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { ShowDate } from "@/components/show-date";

export function ShowSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="input admin-search"><Search size={15} aria-hidden /><input aria-label="Search shows"
    placeholder="Search shows" value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

export function ShowFilters({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return <div className="toolbar admin-command-bar show-list-command-bar"><div className="toolbar-left">{children}</div>{actions}</div>;
}

export const showStatuses = ["To Be Confirmed", "Confirmed", "Completed", "Cancelled"];

export function ShowStatusFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <select className="select filter-select" aria-label="Filter show status" value={value}
    onChange={(event) => onChange(event.target.value)}>
    <option value="All">All statuses</option>
    {showStatuses.map((status) => <option key={status}>{status}</option>)}
  </select>;
}

export function ShowMonthFilter({ value, months, onChange }: {
  value: string; months: string[]; onChange: (value: string) => void;
}) {
  return <select className="select filter-select" aria-label="Filter show month" value={value}
    onChange={(event) => onChange(event.target.value)}>
    <option value="All">All months</option>
    {months.map((month) => <option key={month} value={month}>{new Date(`${month}-01T12:00:00`)
      .toLocaleDateString("en-US", { month: "long", year: "numeric" })}</option>)}
  </select>;
}

export const bangkokToday = () => new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Bangkok" }).format(new Date());

export function compareShowDates(
  a: { date: string; time?: string; name?: string },
  b: { date: string; time?: string; name?: string },
) {
  return (a.date || "9999").localeCompare(b.date || "9999") ||
    (a.time || "24:00").localeCompare(b.time || "24:00") ||
    (a.name ?? "").localeCompare(b.name ?? "");
}

export function ShowListTable({ count, date = true, location = false, city = false, fee = false, children }: {
  count: number; date?: boolean; location?: boolean; city?: boolean; fee?: boolean; children: ReactNode;
}) {
  return <>
    <p className="card-meta show-list-context">{count} shows{date && " · Asia/Bangkok"}</p>
    {count ? <div className="table-wrap"><table role="table" className="table show-list-table"
      data-date={date} data-location={location} data-city={city} data-fee={fee}>
      <thead><tr role="row">{date && <th scope="col">Date</th>}<th scope="col">Show</th>
        {city && <th scope="col" className="show-list-city">City</th>}
        {location && <th scope="col" className="show-list-venue">Location</th>}
        {fee && <th scope="col" className="show-list-fee">Fee</th>}
      </tr></thead><tbody>{children}</tbody>
    </table></div> : <div className="empty">No shows match those filters.</div>}
  </>;
}

export function ShowListTimes({ time, soundCheckTime }: { time?: string; soundCheckTime?: string }) {
  return <>
    {time !== undefined && <div className="admin-mono show-list-time">{time || "Time TBD"} ICT</div>}
    {soundCheckTime && <div className="admin-mono show-list-time show-list-soundcheck">{teamFieldLabels.soundCheckTime} {soundCheckTime} ICT</div>}
  </>;
}

export function ShowListRow({ href, name, date, badges, times, location, city, fee, prefetch }: {
  href: string; name: string; date?: string; badges?: ReactNode; times?: ReactNode;
  location?: ReactNode; city?: ReactNode; fee?: string; prefetch?: false;
}) {
  return <tr role="row">
    {date !== undefined && <td className="show-list-date" role="cell"><ShowDate date={date} /></td>}
    <td className="show-list-info" role="cell">
      <Link className="show-list-title" href={href} prefetch={prefetch}><strong>{name}</strong></Link>
      {badges && <div className="show-list-badges">{badges}</div>}
      {times}
    </td>
    {city !== undefined && <td className="show-list-city" role="cell">{city}</td>}
    {location !== undefined && <td className="show-list-venue" role="cell">{location}</td>}
    {fee !== undefined && <td className="show-list-fee admin-mono" role="cell"><span className="show-list-fee-label">Fee · </span>{fee}</td>}
  </tr>;
}

export function ShowDetailLayout({ title, date, back, backLabel = "Shows", edit, badges, headingAside, schedule, locations, setlist, children }: {
  title: string; date?: string; back: string; backLabel?: string; edit?: ReactNode; badges?: ReactNode;
  headingAside?: ReactNode;
  schedule?: ReactNode; locations?: ReactNode; setlist?: ReactNode; children?: ReactNode;
}) {
  return <>
    <div className="show-detail-tools">
      <Link className="btn btn-quiet admin-icon" href={back} aria-label={backLabel} title={backLabel} prefetch={false}><ArrowLeft size={18} aria-hidden /></Link>
      {edit}
    </div>
    <div className="show-detail-heading">
      <div className="show-title-line">
        <h1 className="page-title">{title}</h1>
        {date && <ShowDate date={date} />}
        {headingAside}
      </div>
      {badges && <div className="show-heading-actions">{badges}</div>}
    </div>
    <div className="show-detail-layout" data-setlist={Boolean(setlist)} data-facts={Boolean(schedule || locations)} data-primary={Boolean(children)}>
      {(schedule || locations) && <div className="show-fact-pair">
        {schedule && <dl className="card card-pad show-facts show-schedule" aria-label="Show schedule">{schedule}</dl>}
        {locations && <dl className="card card-pad show-facts" aria-label="Show locations">{locations}</dl>}
      </div>}
      {setlist}
      {children && <div className="show-detail-primary">{children}</div>}
    </div>
  </>;
}

export function ShowNotes({ children }: { children: ReactNode }) {
  return <section className="card card-pad show-notes"><h2 className="card-title">Notes</h2>{children}</section>;
}

export function ShowRoster({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return <section className="card card-pad show-team">
    <div className="show-section-heading"><h2 className="card-title">Show team</h2>{actions}</div>{children}
  </section>;
}

export function RosterGroup({ role, color, children }: { role: string; color: string; children: ReactNode }) {
  return <fieldset className="show-team-group">
    <legend className="position-tag" style={{ backgroundColor: color }}>{role}</legend>{children}
  </fieldset>;
}
