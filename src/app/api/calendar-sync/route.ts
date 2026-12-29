import { timingSafeEqual } from "node:crypto";
import { configured } from "@/features/workspace/access";
import { calendarOAuthConfigured } from "@/features/workspace/calendar-connection";
import { runCalendarQueue } from "@/features/workspace/calendar";

export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.CALENDAR_WORKER_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!configured() || !calendarOAuthConfigured()) {
    return Response.json({ error: "Calendar not configured" }, { status: 503 });
  }
  try {
    return Response.json({ processed: await runCalendarQueue() });
  } catch {
    return Response.json({ error: "Calendar queue could not be processed" }, { status: 503 });
  }
}
