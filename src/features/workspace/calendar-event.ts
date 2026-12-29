import { createHash, randomUUID } from "node:crypto";
import type { Show } from "@/features/demo/model";
import type { TeamField } from "./fields";
import { formatSetlistText } from "./setlist-text";
import { projectTeamShow, type TeamShow } from "./team-projection";

type CalendarShow = Omit<Show, "id" | "fee" | "expenses"> & { deleted?: boolean };
const timeZone = "Asia/Bangkok";
const sectionSeparator = "------------------------------";

export function calendarEventId(showId: string, generation: number) {
  return "yew" + createHash("sha256").update(`${showId}:${generation}`).digest("hex");
}

export const validGoogleCalendarEventId = (id: string) => /^[0-9a-v]{5,1024}$/.test(id);

export const newGoogleCalendarEventId = () => randomUUID().replaceAll("-", "");

function escapeDescription(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function calendarPrefix(status: CalendarShow["status"], previousSummary: string | undefined) {
  if (status === "To Be Confirmed") return "TBC/ ";
  if (status === "Confirmed") return "CF/ ";
  return publishedCalendarPrefix(previousSummary);
}

export function publishedCalendarPrefix(previousSummary: string | undefined) {
  if (/^(TBC\/|\[To Be Confirmed\])/.test(previousSummary ?? "")) return "TBC/ ";
  if (/^(CF\/|\[(Confirmed|Completed)\])/.test(previousSummary ?? "")) return "CF/ ";
  return "";
}

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone,
});

export function calendarEvent(show: CalendarShow, fields: TeamField[], projected?: TeamShow, previousSummary?: string) {
  if (show.deleted || show.status === "Cancelled" || !fields.includes("date")) return null;
  const shared = projected ?? projectTeamShow({ id: "", details: show }, fields);
  const visible = (field: TeamField) => shared.fields.find((entry) => entry.field === field)?.value;
  const name = visible("teamName") || "Show & Event";
  const prefix = fields.includes("status") ? calendarPrefix(show.status, previousSummary) : "";
  const venue = visible("venue") || shared.venueFallback || "";
  const hotel = visible("hotel");
  const timeLines = [
    fields.includes("soundCheckTime") ? `S/C : ${visible("soundCheckTime") || "-"}` : "",
    fields.includes("time") ? `Show : ${visible("time") || "-"}` : "",
  ].filter(Boolean);
  const location = [venue, visible("venueMapUrl")].filter(Boolean).join(" ");
  const hotelLocation = [hotel, visible("hotelMapUrl")].filter(Boolean).join(" ");
  const locationLines = [
    fields.includes("venue") || fields.includes("venueMapUrl") ? `📍Location : ${location || "-"}` : "",
    fields.includes("hotel") || fields.includes("hotelMapUrl") ? `🏢Hotel : ${hotelLocation || "-"}` : "",
  ].filter(Boolean);
  const blocks = [
    [dateLabel.format(new Date(`${show.date}T12:00:00+07:00`)), "YEW", name].join("\n"),
    timeLines.join("\n"),
    locationLines.join("\n"),
    visible("notes") ? `${sectionSeparator}\n\n${visible("notes")}` : "",
    shared.setlist?.length ? `${sectionSeparator}\n\n${formatSetlistText(name,
      visible("durationMinutes") ? Number(visible("durationMinutes")) : null,
      shared.setlist.map((song) => "space" in song && song.space ? null : song.name ?? "Unavailable song"))}` : "",
  ].filter(Boolean);
  const content = {
    summary: prefix.trimEnd() + name,
    location,
    description: escapeDescription(blocks.join("\n\n")).replaceAll("\n", "<br>"),
  };
  const [start, end] = (visible("time") ?? "").split(/\s*[-–]\s*/);
  if (!start) {
    const tomorrow = new Date(show.date + "T00:00:00Z");
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return { ...content, start: { date: show.date }, end: { date: tomorrow.toISOString().slice(0, 10) } };
  }
  const startDate = new Date(`${show.date}T${start}:00+07:00`);
  const endDate = end ? new Date(`${show.date}T${end}:00+07:00`)
    : new Date(startDate.getTime() + Number(visible("durationMinutes") || 60) * 60_000);
  if (end && endDate <= startDate) endDate.setUTCDate(endDate.getUTCDate() + 1);
  return { ...content, start: { dateTime: startDate.toISOString(), timeZone },
    end: { dateTime: endDate.toISOString(), timeZone } };
}
