import { NextResponse } from "next/server";
import { authClient, configured, workspaceRole } from "@/features/workspace/access";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const base = process.env.WORKSPACE_URL || url.origin;
  const code = url.searchParams.get("code");
  if (!configured() || !code) return NextResponse.redirect(new URL("/login?error=signin", base));
  const auth = await authClient();
  const { error } = await auth.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=signin", base));

  const role = await workspaceRole();
  if (!role) {
    await auth.auth.signOut({ scope: "local" });
    return NextResponse.redirect(new URL("/login?error=access", base));
  }
  return NextResponse.redirect(new URL(role === "admin" ? "/admin/shows" : "/team/shows", base));
}
