import { after } from "next/server";
import { runCalendarQueue } from "./calendar";
import { calendarOAuthConfigured } from "./calendar-connection";

export function scheduleCalendarSync() {
  if (!calendarOAuthConfigured()) return;
  after(async () => {
    try {
      await runCalendarQueue();
    } catch {
      console.error("Could not start Calendar sync after saving. Queued work can be retried.");
    }
  });
}
