import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { database, workspaceIdentity } from "@/features/workspace/access";
import {
  authorizeCalendar, calendarCallbackPath, calendarOAuthConfigured, calendarOAuthCookie,
} from "@/features/workspace/calendar-connection";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const base = process.env.WORKSPACE_URL || url.origin;
  const settings = (status: string) => NextResponse.redirect(new URL(`/admin/access?calendar=${status}#google-calendar`, base));
  const jar = await cookies();
  const [state, verifier, adminId] = (jar.get(calendarOAuthCookie)?.value ?? "").split(".");
  jar.set(calendarOAuthCookie, "", { path: calendarCallbackPath, maxAge: 0 });
  if (!calendarOAuthConfigured()) return settings("setup");
  const code = url.searchParams.get("code");
  if (!state || !verifier || !code || url.searchParams.get("state") !== state) return settings("authorization");

  const admin = await workspaceIdentity();
  if (admin?.role !== "admin" || admin.id !== adminId) return settings("owner");
  try {
    const google = await authorizeCalendar(code, verifier);
    if (google.email !== admin.email) return settings("account");
    const result = await database().rpc("workspace_connect_calendar", {
      p_admin_id: admin.id, p_google_subject: google.subject, p_google_email: google.email,
      p_refresh_token_ciphertext: google.ciphertext,
    });
    if (result.error) return settings("authorization");
    if (result.data !== true) return settings("owner");
  } catch {
    return settings("authorization");
  }
  return settings("choose");
}
