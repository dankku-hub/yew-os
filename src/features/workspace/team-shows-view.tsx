"use client";

import { useState } from "react";
import { PageHeading, StatusBadge } from "@/components/admin-frame";
import { teamFieldLabels, type TeamField } from "./fields";

import type { TeamShow } from "./team-projection";
import { RosterPerson } from "@/features/admin/roster-person";
import { ShowLocation } from "@/features/admin/show-location";
import { SharedReadOnlyAlbum } from "@/features/admin/show-album";
import { formatMinutes, SharedShowSetlist } from "@/features/admin/show-planning";
import { compareShowDates, RosterGroup, ShowMonthFilter, ShowStatusFilter, ShowDetailLayout, ShowFilters, ShowListRow, ShowListTable, ShowListTimes, ShowNotes, ShowRoster, ShowSearch } from "@/features/admin/show-layout";
import { ColorSwatch } from "@/features/admin/option-colors";

function colorTag(name: string, color?: string) {
  return <span className="show-type-label"><ColorSwatch color={color} />{name}</span>;
}

export function TeamShowsList({ shows }: { shows: TeamShow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [month, setMonth] = useState("All");
  const rows = shows.map(({ id, fields, showTypeColor, cityColor, venueFallback }) => ({ id, showTypeColor, cityColor, venueFallback, ...Object.fromEntries(fields.map(({ field, value }) => [field, value])) }) as { id: string; showTypeColor?: string; cityColor?: string; venueFallback?: string } & Partial<Record<TeamField, string>>);
  const fields = new Set(shows[0]?.fields.map(({ field }) => field));
  const showDate = fields.has("date");
  const showLocation = fields.has("venue") || fields.has("venueMapUrl");
  const showCity = fields.has("city");
  const months = [...new Set(rows.flatMap((row) => row.date ? [row.date.slice(0, 7)] : []))].sort();
  const term = query.trim().toLowerCase();
  const visible = rows.filter((row, index) =>
    (status === "All" || row.status === status) && (month === "All" || row.date?.startsWith(month)) &&
    (!term || shows[index].fields.some(({ value }) => value.toLowerCase().includes(term))));
  if (showDate) {
    visible.sort((a, b) => compareShowDates({ date: a.date ?? "", name: a.teamName, time: a.time },
      { date: b.date ?? "", name: b.teamName, time: b.time }));
  }

  return <main className="content">
    <PageHeading title="Shows & Events" />
    {fields.size > 0 && <ShowFilters>
      <ShowSearch value={query} onChange={setQuery} />
      {fields.has("status") && <ShowStatusFilter value={status} onChange={setStatus} />}
      {showDate && <ShowMonthFilter value={month} onChange={setMonth} months={months} />}
    </ShowFilters>}
    <ShowListTable count={visible.length} date={showDate} location={showLocation} city={showCity}>
      {visible.map((row) => <ShowListRow key={row.id} href={`/team/shows/${encodeURIComponent(row.id)}`} prefetch={false}
        name={row.teamName || "Show & Event"} date={showDate ? row.date ?? "" : undefined}
        badges={(row.status || row.showType || row.durationMinutes) ? <>
          {row.status && <StatusBadge>{row.status}</StatusBadge>}
          {(row.showType || row.durationMinutes) && <span className="show-type-and-duration">
            {row.showType && colorTag(row.showType, row.showTypeColor)}
            {row.durationMinutes && <span className="show-title-duration admin-mono">{formatMinutes(Number(row.durationMinutes))}</span>}
          </span>}
        </> : undefined}
        times={<ShowListTimes time={fields.has("time") ? row.time ?? "" : undefined} soundCheckTime={row.soundCheckTime} />}
        location={showLocation ? <ShowLocation url={row.venueMapUrl || ""} name={row.venue || ""} fallback={row.venueFallback} label="venue" resolveName={fields.has("venue")} /> : undefined}
        city={showCity ? <span className="option-color-label"><ColorSwatch color={row.cityColor} />{row.city || "-"}</span> : undefined} />)}
    </ShowListTable>
  </main>;
}

export function TeamShowDetail({ show }: { show: TeamShow }) {
  const get = (key: TeamField) => show.fields.find(({ field }) => field === key)?.value;
  const date = get("date");
  const status = get("status");
  const type = get("showType");
  const schedule = show.fields.filter(({ field }) => field === "time" || field === "soundCheckTime");
  const venue = get("venue");
  const map = get("venueMapUrl");
  const city = get("city");
  const duration = get("durationMinutes");
  const hotel = get("hotel");
  const hotelMap = get("hotelMapUrl");

  const name = get("teamName") || "Show & Event";
  const notes = get("notes");
  const primary = notes !== undefined || show.members || show.photos;
  return <main className="content show-detail-content">
    <ShowDetailLayout title={name} date={date} back="/team/shows"
      badges={(status || type || city || duration) ? <>
        {status && <StatusBadge>{status}</StatusBadge>}
        {(type || duration) && <span className="show-type-and-duration">
          {type && colorTag(type, show.showTypeColor)}
          {duration && <span className="show-title-duration admin-mono">{formatMinutes(Number(duration))}</span>}
        </span>}
        {city && <span className="show-city option-color-label"><ColorSwatch color={show.cityColor} />{city}</span>}
      </> : undefined}
      schedule={schedule.length > 0 ? schedule.map(({ field, value }) =>
        <div key={field}><dt>{teamFieldLabels[field]}</dt><dd>{value ? value.replace("-", "–") : <span className="show-unset">-</span>}</dd></div>) : undefined}
      locations={(venue !== undefined || map !== undefined || hotel !== undefined || hotelMap !== undefined) ? <>
        {(venue !== undefined || map !== undefined) && <div><dt>Venue location</dt><dd><ShowLocation url={map || ""} name={venue || ""} fallback={show.venueFallback} label="venue" resolveName={venue !== undefined} /></dd></div>}
        {(hotel !== undefined || hotelMap !== undefined) && <div><dt>Hotel location</dt><dd><ShowLocation url={hotelMap || ""} name={hotel || ""} label="hotel" resolveName={hotel !== undefined} /></dd></div>}
      </> : undefined}
      setlist={show.setlist && <SharedShowSetlist name={name} duration={duration ? Number(duration) : null}
        entries={show.setlist.map((entry) => ({ id: entry.id, songId: entry.space ? null : entry.id }))}
        songs={show.setlist.flatMap((entry) => !entry.space && entry.seconds > 0 ? [entry] : [])} />}>
      {primary ? <>
        {notes !== undefined && <ShowNotes><div className="show-note-surface"><span className={notes ? "show-description-text" : "show-note-hint"}>{notes || "No notes added."}</span></div></ShowNotes>}
        {show.members && <ShowRoster><div className="show-team-groups">
          {show.members.map(({ role, people, color }) => <RosterGroup key={role} role={role} color={color}>
            <ul>{people.map(({ name, phone }, index) => <li key={`${name}:${index}`}><RosterPerson name={name} phone={phone} /></li>)}</ul>
          </RosterGroup>)}
          {!show.members.length && <span className="card-meta">No team members selected</span>}
        </div></ShowRoster>}
        {show.photos && <SharedReadOnlyAlbum show={{ id: show.id, photoIds: show.photos }} />}
      </> : null}
    </ShowDetailLayout>
  </main>;
}
