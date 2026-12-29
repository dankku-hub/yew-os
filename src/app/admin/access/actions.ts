"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { database, ownerEmail, requireWorkspace } from "@/features/workspace/access";
import { scheduleCalendarSync } from "@/features/workspace/calendar-kick";
import { teamFields, type TeamField } from "@/features/workspace/fields";
import { validId } from "@/features/workspace/shows";

export async function saveAccess(form: FormData) {
  await requireWorkspace("admin");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = form.get("role");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
    (role !== "admin" && role !== "team") || email === ownerEmail()) {
    redirect("/admin/access?error=access");
  }
  // A withdrawn row is retained so re-enabling an email keeps its existing binding.
  const { error } = await database().from("workspace_access")
    .upsert({ email, role, enabled: form.get("enabled") === "on" }, { onConflict: "email" });
  if (error) redirect("/admin/access?error=save");
  revalidatePath("/admin/access");
}

export async function saveVisibility(form: FormData) {
  await requireWorkspace("admin");
  const selected = new Set(form.getAll("fields"));
  const { error } = await database().rpc("workspace_set_team_fields", {
    p_fields: teamFields.filter((field: TeamField) => selected.has(field)),
  });
  if (error) redirect("/admin/access?error=save");
  revalidatePath("/admin/access");
  scheduleCalendarSync();
  revalidatePath("/team/shows", "page");
  revalidatePath("/team/shows/[[...parts]]", "page");
}

export async function retryCalendar(form: FormData) {
  await requireWorkspace("admin");
  const id = form.get("id");
  if (!validId(id)) redirect("/admin/access?error=save");
  const { error } = await database().rpc("workspace_enqueue", { p_id: id });
  if (error) redirect("/admin/access?error=save");
  scheduleCalendarSync();
  revalidatePath("/admin/access");
}
