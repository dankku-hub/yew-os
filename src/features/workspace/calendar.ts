import { newGoogleCalendarEventId, validGoogleCalendarEventId } from "./calendar-event";
import { database } from "./access";
import {
  CalendarConnectionError, calendarAccessToken, googleCalendarRequest, loadCalendarCredentials,
  setCalendarConnectionError, writableCalendar, type CalendarCredentials,
} from "./calendar-connection";
import { reconcileCalendarShow, type CalendarEventLink, type CalendarReconcile, type CalendarShow } from "./calendar-reconcile";
import { loadTeamFields, loadTeamShows } from "./shows";

type Job = { show_id: string; revision: number; generation: number; lease_token: string };
type GoogleEvent = { status?: string; summary?: string; extendedProperties?: { private?: { yewShowId?: string } } };
const linkFields = "calendar_id,event_id,legacy,status_prefix";

function calendarReconcile(db: ReturnType<typeof database>, token: string, activeCalendar: string, showId: string,
  links: CalendarEventLink[], verified: Map<string, Promise<unknown>>): CalendarReconcile {
  async function verify(calendarId: string) {
    if (!verified.has(calendarId)) verified.set(calendarId, writableCalendar(token, calendarId));
    try {
      await verified.get(calendarId);
    } catch (error) {
      if (error instanceof CalendarConnectionError && error.reason === "permissions" && calendarId !== activeCalendar) {
        throw new Error("Google Calendar cannot edit the previous calendar. Restore edit access to finish syncing.");
      }
      throw error;
    }
  }

  const eventsPath = (link: CalendarEventLink) => `/calendars/${encodeURIComponent(link.calendar_id)}/events`;
  const eventPath = (link: CalendarEventLink) => `${eventsPath(link)}/${encodeURIComponent(link.event_id)}`;
  const deleteLink = (link: CalendarEventLink) => db.from("workspace_calendar_events")
    .delete().eq("show_id", showId).eq("calendar_id", link.calendar_id).eq("event_id", link.event_id);

  async function read(link: CalendarEventLink) {
    await verify(link.calendar_id);
    const response = await googleCalendarRequest(token, eventPath(link));
    if (response.status === 404) return {};
    if (response.status === 410) return { tombstone: true as const };
    if (!response.ok) throw new Error(`Google Calendar lookup failed (HTTP ${response.status})`);
    const event = await response.json() as GoogleEvent;
    if (event.status === "cancelled") return { tombstone: true as const };
    if (!link.legacy && event.extendedProperties?.private?.yewShowId !== showId) {
      throw new Error("Google Calendar event is not owned by this show.");
    }
    return { event };
  }

  return {
    links,
    async reserve(calendarId) {
      await verify(calendarId);
      const { data, error } = await db.from("workspace_calendar_events")
        .insert({ show_id: showId, calendar_id: calendarId, event_id: newGoogleCalendarEventId() })
        .select(linkFields).single<CalendarEventLink>();
      if (error) throw new Error("Could not reserve Calendar event ID");
      return data;
    },
    read,
    async write(link, payload, exists) {
      if (!exists && !validGoogleCalendarEventId(link.event_id)) {
        // Older versions reserved IDs rejected by Google. Keep a valid ID before retrying the insert.
        const eventId = newGoogleCalendarEventId();
        const { error } = await db.from("workspace_calendar_events").update({ event_id: eventId, legacy: false })
          .eq("show_id", showId).eq("calendar_id", link.calendar_id).eq("event_id", link.event_id);
        if (error) throw new Error("Could not replace invalid Calendar event ID");
        link.event_id = eventId;
        link.legacy = false;
      }
      const body = { ...payload, extendedProperties: { private: { yewShowId: showId } } };
      const response = exists
        ? await googleCalendarRequest(token, eventPath(link) + "?sendUpdates=none", "PUT", body)
        : await googleCalendarRequest(token, eventsPath(link) + "?sendUpdates=none", "POST", { ...body, id: link.event_id });
      if (response.status === 409 && !exists && (await read(link)).tombstone) {
        const { error } = await deleteLink(link);
        if (error) throw new Error("Could not free deleted Calendar event ID");
        throw new Error("Calendar event was deleted. A replacement has been queued.");
      }
      if (!response.ok) throw new Error(`Google Calendar write failed (HTTP ${response.status})`);
    },
    async rememberPrefix(link, prefix) {
      const { error } = await db.from("workspace_calendar_events").update({ status_prefix: prefix })
        .eq("show_id", showId).eq("calendar_id", link.calendar_id).eq("event_id", link.event_id);
      if (error) throw new Error("Could not save Calendar event status");
    },
    async remove(link) {
      const { event } = await read(link);
      if (event) {
        const response = await googleCalendarRequest(token, eventPath(link) + "?sendUpdates=none", "DELETE");
        if (!response.ok && response.status !== 404 && response.status !== 410) {
          throw new Error(`Google Calendar delete failed (HTTP ${response.status})`);
        }
      }
      const { error } = await deleteLink(link);
      if (error) throw new Error("Could not clear Calendar event link");
    },
  };
}

export async function runCalendarQueue() {
  const db = database();
  let token: string | undefined;
  let previousConnection: CalendarCredentials | null = null;
  let verified = new Map<string, Promise<unknown>>();
  let processed = 0;
  const deadline = Date.now() + 20_000;

  async function prepare(connection: CalendarCredentials) {
    if (!token || previousConnection?.refresh_token_ciphertext !== connection.refresh_token_ciphertext) {
      token = await calendarAccessToken(connection);
      verified = new Map();
    }
    const id = connection.calendar_id!;
    if (!verified.has(id)) verified.set(id, writableCalendar(token, id));
    await verified.get(id);
    await setCalendarConnectionError(connection, null);
    previousConnection = connection;
    return token;
  }

  const initial = await loadCalendarCredentials();
  if (!initial?.calendar_id) return 0;
  try {
    await prepare(initial);
  } catch (error) {
    if (!(error instanceof CalendarConnectionError)) throw error;
    await setCalendarConnectionError(initial, error.reason);
    return 0;
  }

  for (; processed < 10 && Date.now() < deadline; processed++) {
    const claim = await db.rpc("workspace_claim_calendar_job").maybeSingle<Job>();
    if (claim.error) throw new Error("Could not claim a Calendar job");
    if (!claim.data) break;
    const job = claim.data;
    let failure: string | null = null;
    let connection: CalendarCredentials | null = null;
    try {
      // Claim first so a destination change during a write requeues this revision.
      connection = await loadCalendarCredentials();
      if (!connection?.calendar_id) throw new CalendarConnectionError("authorization");
      const accessToken = await prepare(connection);
      const [row, fields, events] = await Promise.all([
        db.from("workspace_shows").select("details").eq("id", job.show_id).single<{ details: CalendarShow }>(),
        loadTeamFields(db),
        db.from("workspace_calendar_events").select(linkFields).eq("show_id", job.show_id)
          .order("created_at").order("calendar_id").returns<CalendarEventLink[]>(),
      ]);
      if (row.error || events.error) throw new Error("Could not load show for Calendar");
      const show = row.data.details;
      const shared = !show.deleted && show.status !== "Cancelled" && fields.includes("date")
        ? (await loadTeamShows(job.show_id, fields, { resolveLinkedNames: true }))[0] : undefined;
      // A concurrent show change will be retried; it must not be mistaken for a removal.
      if (!shared && !show.deleted && show.status !== "Cancelled" && fields.includes("date")) {
        throw new Error("Could not load show for Calendar");
      }
      const sync = calendarReconcile(db, accessToken, connection.calendar_id, job.show_id, events.data, verified);
      await reconcileCalendarShow(connection.calendar_id, show, fields, shared, sync);
    } catch (error) {
      if (error instanceof CalendarConnectionError) {
        const { error: releaseError } = await db.from("workspace_calendar_jobs")
          .update({ lease_until: null, lease_token: null }).eq("show_id", job.show_id).eq("lease_token", job.lease_token);
        if (releaseError) throw new Error("Could not release Calendar job");
        if (connection) await setCalendarConnectionError(connection, error.reason);
        break;
      }
      failure = error instanceof Error && /^(Google Calendar|Calendar event|Could not load show)/.test(error.message)
        ? error.message : "Calendar sync failed. The connection may have timed out.";
    }
    const result = await db.rpc("workspace_finish_calendar_job", {
      p_id: job.show_id, p_token: job.lease_token, p_revision: job.revision,
      p_removed: false, p_error: failure, p_generation: job.generation,
    });
    if (result.error) throw new Error("Could not record Calendar result");
  }
  return processed;
}
