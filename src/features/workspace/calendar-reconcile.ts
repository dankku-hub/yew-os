import { calendarEvent, publishedCalendarPrefix } from "./calendar-event";
import type { TeamField } from "./fields";
import type { TeamShow } from "./team-projection";
import type { Show } from "../demo/model";

export type CalendarShow = Omit<Show, "id" | "fee" | "expenses"> & { deleted?: boolean };
export type CalendarEventLink = { calendar_id: string; event_id: string; legacy: boolean; status_prefix: string | null };
export type CalendarEventPayload = NonNullable<ReturnType<typeof calendarEvent>>;
type CalendarEntry = { summary?: string };

export type CalendarReconcile = {
  links: CalendarEventLink[];
  reserve: (calendarId: string) => Promise<CalendarEventLink>;
  read: (link: CalendarEventLink) => Promise<{ event?: CalendarEntry; tombstone?: true }>;
  write: (link: CalendarEventLink, payload: CalendarEventPayload, exists: boolean) => Promise<void>;
  rememberPrefix: (link: CalendarEventLink, prefix: string) => Promise<void>;
  remove: (link: CalendarEventLink) => Promise<void>;
};

export async function reconcileCalendarShow(
  calendarId: string, show: CalendarShow, fields: TeamField[], shared: TeamShow | undefined, sync: CalendarReconcile,
) {
  let keep: CalendarEventLink | undefined;
  if (shared && show.status === "Completed") {
    // Links arrive oldest first, so completing during a move keeps the old event
    // if it is still present. A completed show never creates an event.
    for (const link of sync.links) {
      const { event } = await sync.read(link);
      if (!event) continue;
      const prefix = link.status_prefix || publishedCalendarPrefix(event.summary);
      const payload = calendarEvent(show, fields, shared, prefix)!;
      if (prefix && prefix !== link.status_prefix) await sync.rememberPrefix(link, prefix);
      await sync.write(link, payload, true);
      keep = link;
      break;
    }
  } else if (shared) {
    keep = sync.links.find((link) => link.calendar_id === calendarId) ?? await sync.reserve(calendarId);
    const { event, tombstone } = await sync.read(keep);
    if (tombstone) {
      await sync.remove(keep);
      throw new Error("Calendar event was deleted. A replacement has been queued.");
    }
    const payload = calendarEvent(show, fields, shared)!;
    await sync.write(keep, payload, Boolean(event));
    const prefix = fields.includes("status") ? publishedCalendarPrefix(payload.summary) : "";
    if (prefix && prefix !== keep.status_prefix) await sync.rememberPrefix(keep, prefix);
  }

  // A retry uses the same reserved ID in the destination, even if a write
  // succeeded remotely but its response (or deletion of the old copy) failed.
  for (const link of sync.links) {
    if (link.event_id !== keep?.event_id || link.calendar_id !== keep.calendar_id) await sync.remove(link);
  }
}
