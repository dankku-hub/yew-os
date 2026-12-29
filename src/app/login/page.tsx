import { Suspense } from "react";
import { redirect } from "next/navigation";
import { configured, workspaceRole } from "@/features/workspace/access";
import { signIn } from "./actions";

async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const role = await workspaceRole();
  if (role) redirect(role === "admin" ? "/admin/shows" : "/team/shows");
  const available = configured() && Boolean(process.env.WORKSPACE_URL);
  return <main className="content">
    <h1 className="page-title">Sign in to YEW OS · Show</h1>
    {!available ? <p>Workspace sign-in has not been configured.</p> : <>
      <p>Use the Google account your workspace administrator has authorized.</p>
      {error && <p role="alert">{error === "access" ? "This Google account has no workspace access." : "Sign-in failed. Please try again."}</p>}
      <form action={signIn}><button className="btn btn-primary">Continue with Google</button></form>
    </>}
  </main>;
}

export default function LoginPage(props: { searchParams: Promise<{ error?: string }> }) {
  return <Suspense fallback={null}><Login {...props} /></Suspense>;
}
