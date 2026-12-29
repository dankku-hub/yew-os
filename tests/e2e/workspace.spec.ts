import { test, expect } from "@playwright/test";
import type { Show } from "../../src/features/demo/model";
import { calendarEvent, calendarEventId, newGoogleCalendarEventId, validGoogleCalendarEventId } from "../../src/features/workspace/calendar-event";
import { reconcileCalendarShow, type CalendarEventLink, type CalendarReconcile } from "../../src/features/workspace/calendar-reconcile";
import type { TeamField } from "../../src/features/workspace/fields";
import { projectTeamShow } from "../../src/features/workspace/team-projection";

const details: Omit<Show, "id"> = {
  name: "Main show title",
  date: "2027-01-31",
  status: "Confirmed",
  time: "23:30-00:15",
  soundCheckTime: "17:00",
  showType: { name: "Festival", color: "red" },
  durationMinutes: null,
  setlist: [],
  notes: "Confidential notes",
  venue: "Main Hall",
  venueMapUrl: "https://maps.google.com/?q=Hall",
  venueMapName: "",
  hotelMapUrl: "",
  hotelMapName: "",
  city: "Bangkok",
  organizer: "",
  projectId: "",
  members: ["private-contact"],
  documents: [],
  photoIds: [],
  fee: 75000,
  expenses: 12000,
};

test("Team gets only the configured fields for every status", () => {
  for (const status of ["To Be Confirmed", "Confirmed", "Completed", "Cancelled"] as const) {
    const result = projectTeamShow({ id: "show-1", details: { ...details, status } }, ["teamName", "status"]);
    expect(result).toEqual({
      id: "show-1",
      fields: [{ field: "teamName", value: "Main show title" }, { field: "status", value: status }],
    });
  }
  expect(projectTeamShow({ id: "show-1", details: { ...details, name: "" } }, ["teamName"]).fields)
    .toEqual([{ field: "teamName", value: "Show & Event" }]);
  const legacyDetails = { ...details, teamName: "Old separate title" };
  expect(projectTeamShow({ id: "show-1", details: legacyDetails }, ["teamName"]).fields)
    .toEqual([{ field: "teamName", value: details.name }]);
  expect(projectTeamShow({ id: "show-1", details }, []).fields).toEqual([]);
});

test("Team shares setlist, roster and tag colors only when enabled", () => {
  const row = { id: "show-1", details: { ...details, setlist: [{ id: "track-1", songId: "song-1" }, { id: "space-1", songId: null }] } };
  const related = {
    songs: [{ id: "song-1", name: "Soundcheck song", seconds: 215 }],
    contacts: [{ id: "private-contact", name: "Test guitarist", roles: ["Band member"],
      phone: "private-phone", accountNumber: "private-bank" }],
    tags: { positions: ["Band member"], optionColors: { positions: { "Band member": "#754A87" } } },
  };
  const visible = projectTeamShow(row, ["teamName", "showType", "setlist", "members"], related);
  expect(visible.setlist).toEqual([{ id: "track-1", name: "Soundcheck song", seconds: 215 }, { id: "space-1", space: true }]);
  expect(visible.members).toEqual([{ role: "Band member", people: [{ name: "Test guitarist" }], color: "#754A87" }]);
  expect(visible.showTypeColor).toBe("red");
  expect(JSON.stringify(visible)).not.toMatch(/private-phone|private-bank|fee|expenses|75000|12000/);
  expect(projectTeamShow(row, ["teamName"], related)).toEqual({
    id: "show-1", fields: [{ field: "teamName", value: details.name }],
  });
});

test("Team detail shares phone numbers for assigned contacts only when Show team is enabled", () => {
  const row = { id: "show-1", details: { ...details, members: ["assigned", "Duplicate Name", "Legacy Name"] } };
  const contacts = [
    { id: "assigned", name: "Assigned person", roles: ["Crew"], phone: "0812345678", accountNumber: "private-bank" },
    { id: "unassigned", name: "Unassigned person", roles: ["Crew"], phone: "0899999999" },
    { id: "duplicate-1", name: "Duplicate Name", roles: ["Crew"], phone: "0800000001" },
    { id: "duplicate-2", name: "Duplicate Name", roles: ["Crew"], phone: "0800000002" },
    { id: "legacy", name: "Legacy Name", roles: ["Crew"], phone: "0800000003" },
  ];
  const related = { contacts, includeRosterPhones: true };
  const detail = projectTeamShow(row, ["members"], related);
  expect(detail.members?.[0].people).toEqual([
    { name: "Assigned person", phone: "0812345678" },
    { name: "Duplicate Name" },
    { name: "Legacy Name", phone: "0800000003" },
  ]);
  expect(JSON.stringify(detail)).not.toMatch(/private-bank|Unassigned person|0899999999|080000000[12]/);
  expect(projectTeamShow(row, [], related).members).toBeUndefined();
  expect(JSON.stringify(projectTeamShow(row, ["members"], { contacts }))).not.toContain("0812345678");
});

test("Legacy roster assignments show known names instead of unresolved contact IDs", () => {
  const missing = "70c81a29-bbc9-46d9-9993-2c5b39e50ab9";
  const row = { id: "show-1", details: { ...details, members: ["c-pee", missing, "Crew Name"] } };
  const show = projectTeamShow(row, ["members"]);
  expect(show.members?.map(({ role, people }) => ({ role, people }))).toEqual([
    { role: "Band member", people: [{ name: "Pee" }] },
    { role: "No position", people: [{ name: "Crew Name" }] },
  ]);
  expect(JSON.stringify(show)).not.toContain(missing);
  const restored = projectTeamShow(row, ["members"], {
    contacts: [{ id: missing, name: "Restored crew", roles: ["Sound engineer"] }],
  });
  expect(restored.members?.find(({ role }) => role === "Sound engineer")?.people).toEqual([{ name: "Restored crew" }]);
});

test("Team receives notes, photos and location names according to each visibility setting", () => {
  const row = { id: "show-1", details: { ...details, photoIds: ["photo-1"],
    venueMapName: "Custom venue", hotelMapName: "https://maps.app.goo.gl/sample",
    hotelMapUrl: "https://maps.app.goo.gl/sample" } };
  const shared = projectTeamShow(row, ["notes", "photos", "venue", "hotel"], { hotelName: "Resolved hotel" });
  expect(shared.photos).toEqual(["photo-1"]);
  expect(shared.fields).toEqual(expect.arrayContaining([
    { field: "notes", value: details.notes },
    { field: "venue", value: "Custom venue" },
    { field: "hotel", value: "Resolved hotel" },
  ]));
  expect(JSON.stringify(shared)).not.toMatch(/https:|fee|expenses/);
  const hidden = projectTeamShow(row, ["venueMapUrl"]);
  expect(hidden.photos).toBeUndefined();
  expect(hidden.venueFallback).toBeUndefined();
  expect(hidden.fields).toEqual([{ field: "venueMapUrl", value: details.venueMapUrl }]);
});

test("Calendar uses the requested layout and shares only allowed fields", () => {
  expect(calendarEvent(details, ["date", "time", "venue"])).toEqual({
    summary: "Show & Event",
    location: "Main Hall",
    description: "31 Jan 2027<br>YEW<br>Show &amp; Event<br><br>Show : 23:30-00:15<br><br>📍Location : Main Hall",
    start: { dateTime: "2027-01-31T16:30:00.000Z", timeZone: "Asia/Bangkok" },
    end: { dateTime: "2027-01-31T17:15:00.000Z", timeZone: "Asia/Bangkok" },
  });
  expect(calendarEvent({ ...details, time: "23:30" }, ["date", "time"])?.end)
    .toEqual({ dateTime: "2027-01-31T17:30:00.000Z", timeZone: "Asia/Bangkok" });
  expect(calendarEvent(details, ["date", "teamName"])?.end).toEqual({ date: "2027-02-01" });
  const fields = ["date", "teamName", "status", "notes", "soundCheckTime", "time", "venue", "venueMapUrl",
    "hotel", "hotelMapUrl", "setlist", "durationMinutes", "members"] as const;
  const calendar = calendarEvent({ ...details, durationMinutes: 45 }, [...fields], {
    id: "show-1", fields: [
      { field: "status", value: "Confirmed" }, { field: "teamName", value: "Main show title" },
      { field: "soundCheckTime", value: "17:00" }, { field: "time", value: "23:30-00:15" },
      { field: "venue", value: "Main Hall" }, { field: "venueMapUrl", value: details.venueMapUrl },
      { field: "hotel", value: "Hotel" }, { field: "hotelMapUrl", value: "https://maps.google.com/?q=Hotel" },
      { field: "notes", value: "A < B & C" }, { field: "durationMinutes", value: "45" },
    ],
    setlist: [{ id: "track", name: "Intro", seconds: 60 }, { id: "spacer", space: true }, { id: "track-2", name: "Encore", seconds: 65 }],
    members: [{ role: "Crew", people: [{ name: "Internal contact", phone: "0812345678" }], color: "#ffffff" }],
  });
  expect(calendar?.summary).toBe("CF/Main show title");
  expect(calendar?.description).toBe([
    "31 Jan 2027", "YEW", "Main show title", "", "S/C : 17:00", "Show : 23:30-00:15", "",
    "📍Location : Main Hall https://maps.google.com/?q=Hall", "🏢Hotel : Hotel https://maps.google.com/?q=Hotel",
    "", "------------------------------", "", "A &lt; B &amp; C", "", "------------------------------", "",
    "Main show title - 45min", "", "1. Intro", "", "2. Encore",
  ].join("<br>"));
  expect(JSON.stringify(calendar)).not.toMatch(/fee|expenses|75000|12000|Internal contact|0812345678/);
});

test("Calendar prefixes pending and confirmed, preserves completion, and removes cancellations", () => {
  const fields = ["date", "teamName", "status"] as const;
  expect(calendarEvent({ ...details, status: "To Be Confirmed" }, [...fields])?.summary).toBe("TBC/Main show title");
  expect(calendarEvent(details, [...fields])?.summary).toBe("CF/Main show title");
  const completed = { ...details, status: "Completed" as const };
  expect(calendarEvent(completed, [...fields], undefined, "TBC/ Old name")?.summary).toBe("TBC/Main show title");
  expect(calendarEvent(completed, [...fields], undefined, "CF/ Old name")?.summary).toBe("CF/Main show title");
  expect(calendarEvent(completed, [...fields], undefined, "[Completed] Old name")?.summary).toBe("CF/Main show title");
  expect(calendarEvent(completed, ["date", "teamName"], undefined, "CF/ Old name")?.summary).toBe("Main show title");
  expect(calendarEvent({ ...details, status: "Cancelled" }, [...fields])).toBeNull();
  expect(calendarEvent({ ...details, deleted: true }, [...fields])).toBeNull();
  expect(calendarEvent(details, ["time"])).toBeNull();
  expect(calendarEventId("show-1", 0)).toBe(calendarEventId("show-1", 0));
  expect(calendarEventId("show-1", 1)).not.toBe(calendarEventId("show-1", 0));
});

test("Workspace and Calendar endpoints deny unauthenticated requests", async ({ request }) => {
  expect((await request.get("/api/workspace")).status()).toBe(401);
  expect((await request.get("/api/workspace?view=team&id=show-1")).status()).toBe(401);
  expect((await request.post("/api/workspace", { data: { mode: "patch", data: { id: "show-1" } } })).status()).toBe(403);
  expect((await request.post("/api/calendar-sync")).status()).toBe(401);
  expect((await request.get("/api/show-photos/show-1/photo-1")).status()).toBe(404);
});

const syncFields: TeamField[] = ["date", "teamName", "status"];
const oldCalendar = { calendar_id: "old", event_id: "oldevent", legacy: false, status_prefix: "CF/ " };

function syncFixture() {
  const links: CalendarEventLink[] = [oldCalendar];
  const events = new Map<string, { summary: string }>([["oldevent", { summary: "CF/ Old name" }]]);
  const order: string[] = [];
  let blockedDelete = false;
  const sync: CalendarReconcile = {
    links,
    async reserve(id) {
      const link = { calendar_id: id, event_id: "newevent", legacy: false, status_prefix: null };
      links.push(link);
      return link;
    },
    async read(link) { return { event: events.get(link.event_id) }; },
    async write(link, payload, exists) {
      order.push(`${exists ? "update" : "insert"} ${link.calendar_id}`);
      events.set(link.event_id, { summary: payload.summary });
    },
    async rememberPrefix() {},
    async remove(link) {
      order.push(`delete ${link.calendar_id}`);
      if (blockedDelete) throw new Error("delete failed");
      events.delete(link.event_id);
    },
  };
  return { sync, events, order, blockDelete(blocked: boolean) { blockedDelete = blocked; } };
}

test("Moving a show retries the same destination event when old calendar cleanup fails", async () => {
  const { sync, events, order, blockDelete } = syncFixture();
  const shared = projectTeamShow({ id: "show-1", details }, syncFields);
  blockDelete(true);
  await expect(reconcileCalendarShow("new", details, syncFields, shared, sync)).rejects.toThrow("delete failed");
  expect(order).toEqual(["insert new", "delete old"]);
  expect(events.size).toBe(2);
  blockDelete(false);
  await reconcileCalendarShow("new", details, syncFields, shared, sync);
  expect(order).toEqual(["insert new", "delete old", "update new", "delete old"]);
  expect([...events]).toEqual([["newevent", { summary: "CF/Main show title" }]]);
});

test("Completed stays in its old calendar, retains the prefix, and can be cancelled there", async () => {
  const { sync, events, order } = syncFixture();
  const completed = { ...details, status: "Completed" as const };
  events.set("oldevent", { summary: "Main show title" });
  const shared = projectTeamShow({ id: "show-1", details: completed }, syncFields);
  await reconcileCalendarShow("new", completed, syncFields, shared, sync);
  expect(events.get("oldevent")?.summary).toBe("CF/Main show title");
  expect(order).toEqual(["update old"]);
  await reconcileCalendarShow("new", { ...details, status: "Cancelled" }, syncFields, undefined, sync);
  expect(order).toEqual(["update old", "delete old"]);
  await reconcileCalendarShow("new", completed, syncFields, shared, { ...sync, links: [] });
  expect(events.size).toBe(0);
});

test("New Google Calendar event IDs satisfy the API rules", () => {
  const ids = [newGoogleCalendarEventId(), newGoogleCalendarEventId()];
  expect(ids.every(validGoogleCalendarEventId)).toBe(true);
  expect(ids[0]).not.toBe(ids[1]);
  expect(validGoogleCalendarEventId(calendarEventId("show-1", 0))).toBe(false);
});
