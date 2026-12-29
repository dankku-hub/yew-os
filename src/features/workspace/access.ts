import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export type Role = "admin" | "team";
type Access = { email: string; role: Role; enabled: boolean; user_id: string | null };

export function localPrototype() {
  return process.env.NODE_ENV !== "production"
    && !process.env.SUPABASE_URL && !process.env.SUPABASE_PUBLISHABLE_KEY
    && !process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.WORKSPACE_OWNER_EMAIL;
}

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
    && process.env.SUPABASE_SERVICE_ROLE_KEY && ownerEmail());
}

export const ownerEmail = () => process.env.WORKSPACE_OWNER_EMAIL?.trim().toLowerCase();

export function database() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function authClient(writable = true) {
  const jar = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (updates) => {
        if (writable) for (const { name, value, options } of updates) jar.set(name, value, options);
      },
    },
  });
}

export async function workspaceIdentity(): Promise<{ id: string; email: string; role: Role } | null> {
  await connection();
  if (!configured()) return null;
  const auth = await authClient(false);
  const { data: { user } } = await auth.auth.getUser();
  const google = user?.identities?.find((identity) => identity.provider === "google"
    && identity.identity_data?.email_verified === true);
  const email = user?.email?.toLowerCase();
  if (!user?.email_confirmed_at || !email || google?.identity_data?.email?.toLowerCase() !== email) return null;

  const db = database();
  if (email === ownerEmail()) {
    const { error } = await db.from("workspace_access").upsert(
      { email, user_id: user.id, role: "admin", enabled: true },
      { onConflict: "email", ignoreDuplicates: true },
    );
    if (error) throw new Error("Could not initialize workspace owner");
  }

  const { data, error } = await db.from("workspace_access").select("*").eq("email", email).maybeSingle<Access>();
  if (error) throw new Error("Could not check workspace access");
  if (!data?.enabled) return null;
  if (data.user_id === user.id) return { id: user.id, email, role: data.role };
  if (data.user_id !== null) return null;
  const bound = await db.from("workspace_access").update({ user_id: user.id })
    .eq("email", email).eq("enabled", true).is("user_id", null).select("*").maybeSingle<Access>();
  if (bound.error) throw new Error("Could not bind workspace access");
  if (bound.data) return { id: user.id, email, role: bound.data.role };
  const current = await db.from("workspace_access").select("*").eq("email", email)
    .eq("user_id", user.id).eq("enabled", true).maybeSingle<Access>();
  if (current.error) throw new Error("Could not check workspace access");
  return current.data ? { id: user.id, email, role: current.data.role } : null;
}

export async function workspaceRole() {
  return (await workspaceIdentity())?.role ?? null;
}

export async function requireWorkspaceIdentity(role?: Role) {
  const identity = await workspaceIdentity();
  if (!identity) redirect("/login");
  if (role === "admin" && identity.role !== "admin") redirect("/team/shows");
  return identity;
}

export async function requireWorkspace(role?: Role) {
  return (await requireWorkspaceIdentity(role)).role;
}
