import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { database } from "./access";

export const calendarCallbackPath = "/auth/calendar/callback";
export const calendarOAuthCookie = "yew_calendar_oauth";

const scopes = [
  "openid", "email",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];

export type CalendarConnection = {
  admin_id: string;
  google_email: string;
  calendar_id: string | null;
  calendar_name: string | null;
  connection_error: "authorization" | "permissions" | null;
};

export type CalendarCredentials = CalendarConnection & { refresh_token_ciphertext: string };
type CalendarEntry = { id: string; summary: string; summaryOverride?: string; primary?: boolean; accessRole: string };

export class CalendarConnectionError extends Error {
  constructor(readonly reason: "authorization" | "permissions") {
    super(reason === "authorization" ? "Reconnect Google Calendar." : "The connected account can no longer edit the destination calendar.");
  }
}

function encryptionKey() {
  return Buffer.from(process.env.GOOGLE_CALENDAR_TOKEN_KEY ?? "", "base64");
}

export function calendarOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_CALENDAR_CLIENT_SECRET
    && process.env.WORKSPACE_URL && encryptionKey().length === 32);
}

export function calendarRedirectUri() {
  return new URL(calendarCallbackPath, process.env.WORKSPACE_URL).href;
}

export function encryptCalendarToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

function decryptCalendarToken(value: string) {
  const [iv, tag, ciphertext] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export async function loadCalendarCredentials() {
  const { data, error } = await database().from("workspace_calendar_connection")
    .select("admin_id,google_email,calendar_id,calendar_name,connection_error,refresh_token_ciphertext")
    .eq("singleton", true).maybeSingle<CalendarCredentials>();
  if (error) throw new Error("Could not load Calendar connection");
  return data;
}

export async function setCalendarConnectionError(connection: CalendarCredentials, reason: CalendarConnection["connection_error"]) {
  if (connection.connection_error === reason) return;
  let query = database().from("workspace_calendar_connection").update({ connection_error: reason })
    .eq("singleton", true).eq("refresh_token_ciphertext", connection.refresh_token_ciphertext);
  query = connection.calendar_id ? query.eq("calendar_id", connection.calendar_id) : query.is("calendar_id", null);
  const { error } = await query;
  if (error) throw new Error("Could not record Calendar connection status");
}

export function googleCalendarConsentUrl(state: string, challenge: string, email: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CALENDAR_CLIENT_ID!,
    redirect_uri: calendarRedirectUri(),
    response_type: "code",
    scope: scopes.join(" "),
    access_type: "offline",
    prompt: "consent select_account",
    login_hint: email,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return url.href;
}

async function googleToken(parameters: Record<string, string>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CALENDAR_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET!,
      ...parameters,
    }),
  });
  const token = await response.json() as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
  if (["invalid_grant", "invalid_client", "unauthorized_client"].includes(token.error ?? "")) {
    throw new CalendarConnectionError("authorization");
  }
  if (!response.ok || !token.access_token) throw new Error("Google Calendar token request failed");
  return { ...token, access_token: token.access_token };
}

export async function authorizeCalendar(code: string, verifier: string) {
  const token = await googleToken({
    grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: calendarRedirectUri(),
  });
  const granted = new Set(token.scope?.split(" "));
  if (!token.refresh_token || !scopes.slice(2).every((scope) => granted.has(scope))) {
    throw new CalendarConnectionError("authorization");
  }
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!response.ok) throw new CalendarConnectionError("authorization");
  const identity = await response.json() as { sub?: string; email?: string; email_verified?: boolean };
  if (!identity.sub || !identity.email || identity.email_verified !== true) throw new CalendarConnectionError("authorization");
  return { subject: identity.sub, email: identity.email.toLowerCase(), ciphertext: encryptCalendarToken(token.refresh_token) };
}

export async function calendarAccessToken(connection: CalendarCredentials) {
  let refreshToken: string;
  try {
    refreshToken = decryptCalendarToken(connection.refresh_token_ciphertext);
  } catch {
    throw new CalendarConnectionError("authorization");
  }
  return (await googleToken({ grant_type: "refresh_token", refresh_token: refreshToken })).access_token;
}

export async function googleCalendarRequest(token: string, path: string, method = "GET", body?: unknown) {
  const response = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401) throw new CalendarConnectionError("authorization");
  return response;
}

const writable = (entry: CalendarEntry) => entry.accessRole === "owner" || entry.accessRole === "writer";

export async function writableCalendar(token: string, id: string) {
  const response = await googleCalendarRequest(token, `/users/me/calendarList/${encodeURIComponent(id)}`);
  if (response.status === 404 || response.status === 410) throw new CalendarConnectionError("permissions");
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { error?: { errors?: { reason?: string }[] } } | null;
    if (response.status === 403 && error?.error?.errors?.some(({ reason }) =>
      reason === "forbidden" || reason === "insufficientPermissions")) throw new CalendarConnectionError("permissions");
    throw new Error(`Google Calendar permissions check failed (HTTP ${response.status})`);
  }
  const entry = await response.json() as CalendarEntry;
  if (!writable(entry)) throw new CalendarConnectionError("permissions");
  return { id: entry.id, name: entry.summaryOverride || entry.summary || entry.id, primary: entry.primary === true };
}

export async function listWritableCalendars(token: string) {
  const calendars = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({ minAccessRole: "writer", maxResults: "250", showHidden: "true" });
    if (pageToken) query.set("pageToken", pageToken);
    const response = await googleCalendarRequest(token, `/users/me/calendarList?${query}`);
    if (!response.ok) throw new Error(`Google Calendar list failed (HTTP ${response.status})`);
    const page = await response.json() as { items?: CalendarEntry[]; nextPageToken?: string };
    for (const entry of page.items ?? []) {
      if (writable(entry)) calendars.push({ id: entry.id, name: entry.summaryOverride || entry.summary || entry.id, primary: entry.primary === true });
    }
    pageToken = page.nextPageToken;
  } while (pageToken);
  return calendars;
}
