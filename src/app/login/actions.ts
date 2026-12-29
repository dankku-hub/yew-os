"use server";

import { redirect } from "next/navigation";
import { authClient, configured } from "@/features/workspace/access";

export async function signIn() {
  if (!configured() || !process.env.WORKSPACE_URL) redirect("/login?error=setup");
  const auth = await authClient();
  const { data, error } = await auth.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", process.env.WORKSPACE_URL).href,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/login?error=signin");
  redirect(data.url);
}

export async function signOut() {
  if (configured()) {
    const auth = await authClient();
    await auth.auth.signOut({ scope: "local" });
  }
  redirect("/login");
}
