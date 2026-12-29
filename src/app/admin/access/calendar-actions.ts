"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { database, requireWorkspaceIdentity } from "@/features/workspace/access";
import {
  CalendarConnectionError, calendarAccessToken, calendarCallbackPath, calendarOAuthConfigured, calendarOAuthCookie,
  googleCalendarConsentUrl, loadCalendarCredentials, setCalendarConnectionError, writableCalendar,
} from "@/features/workspace/calendar-connection";

export async function connectCalendar() {
  const admin = await requireWorkspaceIdentity("admin");
  if (!calendarOAuthConfigured()) redirect("/admin/access?calendar=setup#google-calendar");
  const existing = await loadCalendarCredentials();
  if (existing && existing.admin_id !== admin.id) redirect("/admin/access?calendar=owner#google-calendar");

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  (await cookies()).set(calendarOAuthCookie, [state, verifier, admin.id].join("."), {
    path: calendarCallbackPath,
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(process.env.WORKSPACE_URL!).protocol === "https:",
    maxAge: 600,
  });
  redirect(googleCalendarConsentUrl(state, challenge, admin.email));
}

export async function selectCalendar(form: FormData) {
  const admin = await requireWorkspaceIdentity("admin");
  if (!calendarOAuthConfigured()) redirect("/admin/access?calendar=setup#google-calendar");
  const connection = await loadCalendarCredentials();
  if (!connection || connection.admin_id !== admin.id) redirect("/admin/access?calendar=owner#google-calendar");

  const id = form.get("calendarId");
  if (typeof id !== "string" || !id || id.length > 1024) redirect("/admin/access?calendar=selection#google-calendar");
  let step = "selection";
  try {
    const token = await calendarAccessToken(connection);
    const selected = await writableCalendar(token, id);
    const legacyId = !connection.calendar_id ? process.env.GOOGLE_CALENDAR_ID : undefined;
    step = "legacy";
    const legacy = legacyId === id ? selected : legacyId ? await writableCalendar(token, legacyId) : null;
    step = "selection";
    const result = await database().rpc("workspace_select_calendar", {
      p_admin_id: admin.id, p_calendar_id: selected.id, p_calendar_name: selected.name,
      p_legacy_calendar_id: legacy?.id ?? null,
    });
    if (result.error || result.data !== true) throw new Error("Could not save Calendar selection");
  } catch (error) {
    if (error instanceof CalendarConnectionError && error.reason === "authorization") {
      await setCalendarConnectionError(connection, "authorization");
      redirect("/admin/access?calendar=authorization#google-calendar");
    }
    redirect(`/admin/access?calendar=${step}#google-calendar`);
  }
  redirect("/admin/access?calendar=saved#google-calendar");
}
