import { validLedger, type Ledger } from "./show-finance";
import type { Contact, Show, Song } from "@/features/demo/model";
import { resolveMapLocation } from "@/features/admin/resolve-map-location";
import { seedState } from "@/features/demo/seed";
import { database } from "./access";
import type { TeamField } from "./fields";
import { projectTeamShow, type ShowRow, type TagOptions } from "./team-projection";

const textFields = [
  "name", "date", "time", "soundCheckTime", "notes", "venueMapUrl",
  "venueMapName", "hotelMapUrl", "hotelMapName", "venue", "city", "organizer", "projectId",
] as const;

export const deletedShowMarker = '{"deleted":true}';
export const showPhotosBucket = "workspace-show-photos";

const statuses = ["To Be Confirmed", "Confirmed", "Completed", "Cancelled"];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id);

const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d(?:\s*[–-]\s*(?:[01]\d|2[0-3]):[0-5]\d)?$/;

export class WorkspaceInputError extends Error {}

export function showInput(input: unknown, patch: boolean) {
  if (!record(input) || !validId(input.id)) throw new WorkspaceInputError("Invalid show ID");
  const details: Record<string, unknown> = {};
  const finance: Record<string, number | Ledger> = {};
  if (input.ledger !== undefined) {
    if (!validLedger(input.ledger)) throw new WorkspaceInputError("Invalid show ledger");
    finance.ledger = input.ledger;
  }

  for (const field of textFields) {
    const value = input[field];
    if (value === undefined && patch) continue;
    if (typeof value !== "string" || value.length > 16000) throw new WorkspaceInputError("Invalid " + field);
    if (field === "name" && !value.trim()) throw new WorkspaceInputError("Enter the show name");
    if (field === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) {
      throw new WorkspaceInputError("Enter a valid date");
    }
    if ((field === "time" || field === "soundCheckTime") && value && !validTime.test(value)) {
      throw new WorkspaceInputError("Enter a valid time");
    }
    details[field] = value.trim();
  }

  const validators = {
    status: (value: unknown) => typeof value === "string" && statuses.includes(value),
    showType: (value: unknown) => value === null || (record(value) && typeof value.name === "string" && typeof value.color === "string"),
    durationMinutes: (value: unknown) => value === null ||
      (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1440),
    members: (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string"),
    photoIds: (value: unknown) => Array.isArray(value) && value.every(validId),
    documents: (value: unknown) => Array.isArray(value) && value.every((item) =>
      record(item) && typeof item.label === "string" && typeof item.url === "string"),
    setlist: (value: unknown) => Array.isArray(value) && value.every((item) =>
      record(item) && validId(item.id) && (item.songId === null || validId(item.songId))),
  };

  for (const [field, validate] of Object.entries(validators)) {
    if (patch && input[field] === undefined) continue;
    if (!validate(input[field])) throw new WorkspaceInputError("Invalid " + field);
    details[field] = input[field];
  }
  for (const field of ["fee", "expenses"]) {
    const value = input[field];
    if (patch && value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new WorkspaceInputError("Invalid " + field);
    }
    finance[field] = value;
  }
  return { p_id: input.id, p_details: details, p_finance: finance };
}

export function contactInput(input: unknown): Contact {
  if (!record(input) || !validId(input.id) ||
    !["name", "phone", "bankName", "accountName", "accountNumber"].every((key) =>
      typeof input[key] === "string" && input[key].length <= 500) ||
    !Array.isArray(input.roles) || !input.roles.every((role) => typeof role === "string" && role.length <= 500)) {
    throw new WorkspaceInputError("Invalid contact");
  }
  const { id, name, phone, roles, bankName, accountName, accountNumber } = input as Contact;
  return { id, name, phone, roles, bankName, accountName, accountNumber };
}

export function songInput(input: unknown): Song {
  if (!record(input) || !validId(input.id) ||
    typeof input.name !== "string" || !input.name.trim() || input.name.length > 500 ||
    typeof input.seconds !== "number" || !Number.isInteger(input.seconds) || input.seconds < 1 || input.seconds > 5999) {
    throw new WorkspaceInputError("Enter a song name and a duration between 00:01 and 99:59");
  }
  return { id: input.id, name: input.name.trim(), seconds: input.seconds };
}

export function tagOptionsInput(input: unknown): TagOptions {
  if (!record(input) || !Array.isArray(input.positions) ||
    !input.positions.every((position) => typeof position === "string" && position.length <= 500)) {
    throw new WorkspaceInputError("Invalid tag settings");
  }
  const optionColors: TagOptions["optionColors"] = {};
  for (const group of ["positions", "cities"] as const) {
    const colors = record(input.optionColors) ? input.optionColors[group] : undefined;
    if (record(colors)) optionColors[group] = Object.fromEntries(Object.entries(colors).filter(
      ([key, color]) => key.length <= 500 && typeof color === "string" && /^#[a-f0-9]{6}$/i.test(color),
    )) as Record<string, string>;
  }
  return { positions: input.positions, optionColors };
}

async function loadTagOptions(db = database()) {
  const { data, error } = await db.from("workspace_settings").select("team_tag_options")
    .single<{ team_tag_options: TagOptions | null }>();
  if (error) throw new Error("Could not load tag settings");
  return data.team_tag_options;
}

type AdminShowRow = ShowRow & { workspace_show_finance: { fee: number; expenses: number; ledger: Ledger | null } | null };
type ContactRow = { id: string; details: Omit<Contact, "id" | "bankName" | "accountName" | "accountNumber">;
  workspace_contact_bank: { bank_name: string; account_name: string; account_number: string } | null };

export async function loadAdminWorkspace() {
  const db = database();
  const shows: Show[] = [];
  const contacts: Contact[] = [];
  const songs: Song[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("workspace_shows")
      .select("id,details,workspace_show_finance(fee,expenses,ledger)").not("details", "cs", deletedShowMarker).order("id")
      .range(offset, offset + 499).returns<AdminShowRow[]>();
    if (error) throw new Error("Could not load shows");
    for (const row of data) {
      shows.push({ ...row.details, id: row.id, fee: row.workspace_show_finance?.fee ?? 0,
        ledger: row.workspace_show_finance?.ledger ?? undefined, expenses: row.workspace_show_finance?.expenses ?? 0 });
    }
    if (data.length < 500) break;
  }
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("workspace_contacts")
      .select("id,details,workspace_contact_bank(bank_name,account_name,account_number)").order("id")
      .range(offset, offset + 499).returns<ContactRow[]>();
    if (error) throw new Error("Could not load contacts");
    for (const row of data) {
      const bank = row.workspace_contact_bank;
      contacts.push({ ...row.details, id: row.id, bankName: bank?.bank_name ?? "",
        accountName: bank?.account_name ?? "", accountNumber: bank?.account_number ?? "" });
    }
    if (data.length < 500) break;
  }
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("workspace_songs").select("id,name,seconds")
      .order("created_at").order("id").range(offset, offset + 499).returns<Song[]>();
    if (error) throw new Error("Could not load the song library");
    songs.push(...data);
    if (data.length < 500) break;
  }
  return { shows, contacts, songs, tags: await loadTagOptions(db) };
}

export async function loadTeamFields(db = database()) {
  const { data, error } = await db.from("workspace_settings").select("team_fields")
    .single<{ team_fields: TeamField[] }>();
  if (error) throw new Error("Could not load team settings");
  return data.team_fields;
}

export async function loadTeamShows(id?: string, selectedFields?: TeamField[],
  { resolveLinkedNames = false, includeRosterPhones = false } = {}) {
  const db = database();
  const fields = selectedFields ?? await loadTeamFields(db);
  const result: ReturnType<typeof projectTeamShow>[] = [];
  const tags = fields.includes("city") || fields.includes("members") ? await loadTagOptions(db) : null;
  for (let offset = 0; ; offset += 500) {
    let query = db.from("workspace_shows").select("id,details").not("details", "cs", deletedShowMarker);
    if (id) query = query.eq("id", id);
    else if (fields.includes("date")) query = query.order("details->>date");
    const { data, error } = await query.order("id").range(offset, offset + 499).returns<ShowRow[]>();
    if (error) throw new Error("Could not load team shows");
    const songIds = fields.includes("setlist") ?
      [...new Set(data.flatMap((row) => (row.details.setlist ?? []).map(({ songId }) => songId)))].filter(validId) : [];
    const songs: Song[] = [];
    for (let index = 0; index < songIds.length; index += 100) {
      const tracks = await db.from("workspace_songs").select("id,name,seconds")
        .in("id", songIds.slice(index, index + 100)).returns<Song[]>();
      if (tracks.error) throw new Error("Could not load setlist songs");
      songs.push(...tracks.data);
    }
    const sharePhones = Boolean(id && includeRosterPhones);
    const contacts: (Pick<Contact, "id" | "name" | "roles"> & { phone?: string | null })[] = [];
    const rosterColumns = sharePhones ? "id,name:details->>name,roles:details->roles,phone:details->>phone"
      : "id,name:details->>name,roles:details->roles";
    if (fields.includes("members") && data.some((row) => row.details.members?.length)) {
      for (let index = 0; ; index += 500) {
        const roster = await db.from("workspace_contacts").select(rosterColumns)
          .order("id").range(index, index + 499).returns<typeof contacts>();
        if (roster.error) throw new Error("Could not load the show roster");
        contacts.push(...roster.data);
        if (roster.data.length < 500) break;
      }
    }
    const locations = new Map<string, ReturnType<typeof resolveMapLocation>>();
    const nameOnly = async (field: "venue" | "hotel", linkField: "venueMapUrl" | "hotelMapUrl", url?: string, name?: string) => {
      if (!fields.includes(field) || (!resolveLinkedNames && fields.includes(linkField)) || !url || (name && !/^https?:/i.test(name))) return undefined;
      if (!locations.has(url)) locations.set(url, resolveMapLocation(url));
      return (await locations.get(url))?.name ?? undefined;
    };
    result.push(...await Promise.all(data.map(async (row) => {
      const [venueName, hotelName] = await Promise.all([
        nameOnly("venue", "venueMapUrl", row.details.venueMapUrl, row.details.venueMapName),
        nameOnly("hotel", "hotelMapUrl", row.details.hotelMapUrl, row.details.hotelMapName),
      ]);
      return projectTeamShow(row, fields, { songs, contacts, includeRosterPhones: sharePhones, tags: tags ?? { positions: seedState.options.positions }, venueName, hotelName });
    })));
    if (data.length < 500) return result;
  }
}
