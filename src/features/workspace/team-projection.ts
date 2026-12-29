import type { Contact, Show, Song, WorkspaceOptions } from "@/features/demo/model";
import { seedState } from "@/features/demo/seed";
import { teamFields, type TeamField } from "./fields";

export type ShowRow = { id: string; details: Omit<Show, "id" | "fee" | "expenses"> };

function httpLink(value?: string) {
  try {
    const url = new URL(value ?? "");
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function showVenue(show: ShowRow["details"]) {
  // A map link has its own visibility setting.
  return [show.venueMapName, show.venue].find((value) => value && !httpLink(value)) ?? "";
}

export type TagOptions = Pick<WorkspaceOptions, "positions"> & {
  optionColors?: Pick<NonNullable<WorkspaceOptions["optionColors"]>, "positions" | "cities">;
};

export function positionColor(position: string, options: TagOptions) {
  const configured = Object.hasOwn(options.optionColors?.positions ?? {}, position)
    ? options.optionColors?.positions?.[position] : undefined;
  if (configured) return configured;
  const index = options.positions.indexOf(position);
  const hash = [...position].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
  return `hsl(${index >= 0 ? Math.round(index * 137.508) % 360 : hash} 48% 34%)`;
}

type RosterContact = Pick<Contact, "id" | "name" | "roles"> & { phone?: string | null };
type RosterPerson = { name: string; phone?: string };

export function resolveShowMember(member: string, contacts: RosterContact[]) {
  const byId = contacts.find(({ id }) => id === member);
  const byName = byId ? [] : contacts.filter(({ name }) => name === member);
  const current = byId ?? byName[0];
  if (current) return {
    name: current.name,
    roles: current.roles,
    phone: byId || byName.length === 1 ? current.phone?.trim() : undefined,
  };
  const original = seedState.contacts.find(({ id }) => id === member);
  if (original) return { name: original.name, roles: original.roles };
  // Imported shows may contain legacy display names or references to contacts
  // that were stored only in the original browser.
  if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(member) || /^c-[a-z0-9_-]+$/i.test(member)) return null;
  return member.trim() ? { name: member.trim(), roles: [] } : null;
}

type TeamDetails = {
  songs?: Song[];
  contacts?: RosterContact[];
  includeRosterPhones?: boolean;
  tags?: TagOptions;
  venueName?: string;
  hotelName?: string;
};

type ScalarField = Exclude<TeamField, "setlist" | "members" | "photos">;

export function projectTeamShow(row: ShowRow, fields: TeamField[], related: TeamDetails = {}) {
  const show = row.details;
  const venueName = show.venueMapName?.trim();
  const customVenue = venueName && venueName !== show.venueMapUrl && !httpLink(venueName) ? venueName : "";
  const venueFallback = show.venue && !httpLink(show.venue) ? show.venue : "";
  const values: Record<ScalarField, string> = {
    teamName: show.name?.trim() || "Show & Event",
    date: show.date,
    time: show.time,
    soundCheckTime: show.soundCheckTime,
    venue: customVenue || related.venueName || (fields.includes("venueMapUrl") && httpLink(show.venueMapUrl) ? "" : venueFallback),
    venueMapUrl: httpLink(show.venueMapUrl),
    showType: show.showType?.name ?? "",
    status: show.status,
    city: show.city ?? "",
    durationMinutes: show.durationMinutes == null ? "" : String(show.durationMinutes),
    hotel: related.hotelName || (show.hotelMapName && !httpLink(show.hotelMapName) ? show.hotelMapName : ""),
    notes: show.notes ?? "",
    hotelMapUrl: httpLink(show.hotelMapUrl),
  };
  const trackById = new Map(related.songs?.map((song) => [song.id, song]));
  const groups = new Map<string, RosterPerson[]>();
  if (fields.includes("members")) {
    for (const member of show.members ?? []) {
      const contact = resolveShowMember(member, related.contacts ?? []);
      if (!contact) continue;
      for (const role of new Set(contact.roles.length ? contact.roles : ["No position"])) {
        const people = groups.get(role) ?? [];
        people.push({ name: contact.name, ...(related.includeRosterPhones && contact.phone ? { phone: contact.phone } : {}) });
        groups.set(role, people);
      }
    }
  }
  return {
    id: row.id,
    fields: teamFields.flatMap((field) => {
      if (field === "setlist" || field === "members" || field === "photos" || !fields.includes(field)) return [];
      return [{ field, value: values[field] ?? "" }];
    }),
    ...(fields.includes("venue") && fields.includes("venueMapUrl") && venueFallback ? { venueFallback } : {}),
    ...(fields.includes("showType") && show.showType?.color ? { showTypeColor: show.showType.color } : {}),
    ...(fields.includes("city") && related.tags?.optionColors?.cities?.[show.city] ?
      { cityColor: related.tags.optionColors.cities[show.city] } : {}),
    ...(fields.includes("setlist") ? { setlist: (show.setlist ?? []).map(({ id, songId }) => {
      if (songId === null) return { id, space: true as const };
      const song = trackById.get(songId);
      return { id, name: song?.name ?? "Unavailable song", seconds: song?.seconds ?? 0 };
    }) } : {}),
    ...(fields.includes("photos") ? { photos: show.photoIds ?? [] } : {}),
    ...(fields.includes("members") ? { members: [...groups].map(([role, people]) =>
      ({ role, people, color: positionColor(role, related.tags ?? { positions: [] }) })) } : {}),
  };
}

export type TeamShow = ReturnType<typeof projectTeamShow>;
