import { connectionInterrupted, saveShowLedger } from "@/features/workspace/save-show-ledger";
import { database, workspaceRole } from "@/features/workspace/access";
import { scheduleCalendarSync } from "@/features/workspace/calendar-kick";
import { contactInput, loadAdminWorkspace, loadTeamShows, showInput, showPhotosBucket, songInput, tagOptionsInput, validId, WorkspaceInputError } from "@/features/workspace/shows";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const role = await workspaceRole();
  if (!role) return json({ error: "Sign in to the workspace" }, 401);
  const url = new URL(request.url);
  if (url.searchParams.get("view") === "team") {
    const id = url.searchParams.get("id") || undefined;
    return json(await loadTeamShows(id, undefined, { includeRosterPhones: Boolean(id) }));
  }
  if (role !== "admin") return json({ error: "Admin access required" }, 403);
  return json(await loadAdminWorkspace());
}

export async function POST(request: Request) {
  const origin = process.env.WORKSPACE_URL && new URL(process.env.WORKSPACE_URL).origin;
  if (!origin || request.headers.get("origin") !== origin) {
    return json({ error: "Open the workspace at its configured address and try again." }, 403);
  }
  if (await workspaceRole() !== "admin") {
    return json({ error: "Sign in again with an Admin account before saving." }, 403);
  }

  try {
    const { mode, data } = await request.json();
    const db = database();
    if (mode === "tags" || mode === "initialize-tags") {
      const tags = tagOptionsInput(data);
      let update = db.from("workspace_settings").update({ team_tag_options: tags }).eq("singleton", true);
      if (mode === "initialize-tags") update = update.is("team_tag_options", null);
      const { error } = await update;
      if (error) throw error;
      return json({ saved: true });
    }
    if (mode === "song" || mode === "import-songs") {
      const songs = mode === "song" ? [songInput(data)] : Array.isArray(data) && data.length <= 500
        ? data.map(songInput) : null;
      if (!songs) return json({ error: "Invalid song library" }, 400);
      const { error } = await db.from("workspace_songs").upsert(songs, {
        onConflict: "id",
        ignoreDuplicates: mode === "import-songs",
      });
      if (error) throw error;
      scheduleCalendarSync();
      return json({ saved: mode === "song" ? songs[0] : true });
    }
    if (mode === "import-contacts") {
      if (!Array.isArray(data) || data.length > 500) return json({ error: "Invalid contact list" }, 400);
      const contacts = data.map((row) => contactInput({
        id: row?.id, name: row?.name, roles: row?.roles,
        phone: "", bankName: "", accountName: "", accountNumber: "",
      }));
      const rows = contacts.map(({ id, name, roles }) => ({ id, details: { name, roles, phone: "" } }));
      const { data: inserted, error } = await db.from("workspace_contacts")
        .upsert(rows, { onConflict: "id", ignoreDuplicates: true }).select("id");
      if (error) throw error;
      return json({ saved: inserted.length });
    }
    if (mode === "delete-show") {
      const id: unknown = data?.id;
      if (!validId(id)) return json({ error: "Invalid show ID" }, 400);
      const { data: photoIds, error } = await db.rpc("workspace_delete_show", { p_id: id });
      if (error) throw error;
      scheduleCalendarSync();
      const paths = Array.isArray(photoIds) ? photoIds.filter(validId).map((photoId) => `${id}/${photoId}`) : [];
      if (paths.length) {
        const { error: storageError } = await db.storage.from(showPhotosBucket).remove(paths);
        if (storageError) return json({ error: "Show removed from the workspace. Try deleting again to finish removing its images." }, 502);
      }
      return json({ saved: true });
    }
    if (mode === "delete-contact") {
      if (!validId(data?.id)) return json({ error: "Invalid contact ID" }, 400);
      const { data: memberKeys, error } = await db.rpc("workspace_delete_contact", { p_id: data.id });
      if (error) throw error;
      return json({ saved: memberKeys });
    }
    if (mode === "contact") {
      const contact = contactInput(data);
      const { error } = await db.rpc("workspace_save_contact", { p_contact: contact });
      if (error) throw error;
      return json({ saved: contact });
    }
    if (!["save", "patch", "import"].includes(mode)) return json({ error: "Invalid operation" }, 400);
    const input = showInput(data, mode === "patch");
    const financeOnly = mode === "patch" && input.p_finance.ledger !== undefined && Object.keys(input.p_details).length === 0;
    const write = () => db.rpc("workspace_save_show", { ...input, p_mode: mode });
    const { data: saved, error } = financeOnly ? await saveShowLedger(() => write().throwOnError()) : await write();
    if (error) throw error;
    if (saved) scheduleCalendarSync();
    return json({ saved });
  } catch (error) {
    if (error instanceof WorkspaceInputError) return json({ error: error.message }, 400);
    if (connectionInterrupted(error)) {
      return json({ error: "การเชื่อมต่อฐานข้อมูลขัดข้อง ข้อมูลที่กรอกยังอยู่ในหน้า กรุณากดบันทึกอีกครั้ง" }, 503);
    }
    if (error instanceof SyntaxError || error instanceof TypeError) return json({ error: "Invalid request" }, 400);
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "P0002") return json({ error: "This show is no longer available." }, 404);
    console.error("Workspace save failed", { code });
    return json({ error: "Workspace save failed. Your changes are still in the form. Try saving again." }, 500);
  }
}
