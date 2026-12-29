import { database, workspaceRole } from "@/features/workspace/access";
import { deletedShowMarker, loadTeamFields, showPhotosBucket, validId } from "@/features/workspace/shows";

type Context = { params: Promise<{ showId: string; photoId: string }> };
const types = ["image/jpeg", "image/png", "image/webp"];
const limit = 10 * 1024 * 1024;

function response(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_request: Request, { params }: Context) {
  const role = await workspaceRole();
  if (!role || (role === "team" && !(await loadTeamFields()).includes("photos"))) return response(404);
  const { showId, photoId } = await params;
  if (!validId(showId) || !validId(photoId)) return response(404);

  const db = database();
  const show = await db.from("workspace_shows").select("details").eq("id", showId).not("details", "cs", deletedShowMarker)
    .maybeSingle<{ details: { photoIds?: string[] } }>();
  if (show.error || !show.data?.details.photoIds?.includes(photoId)) return response(404);
  const { data, error } = await db.storage.from(showPhotosBucket).download(`${showId}/${photoId}`);
  if (error || !data || !types.includes(data.type)) return response(404);
  return new Response(data, { headers: {
    "Content-Type": data.type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}

export async function POST(request: Request, { params }: Context) {
  const base = process.env.WORKSPACE_URL;
  if (!base || request.headers.get("origin") !== new URL(base).origin || await workspaceRole() !== "admin") return response(403);
  const { showId, photoId } = await params;
  if (!validId(showId) || !validId(photoId)) return response(400);
  const type = request.headers.get("content-type") ?? "";
  if (!types.includes(type)) return response(415);
  if (Number(request.headers.get("content-length")) > limit) return response(413);

  const db = database();
  const show = await db.from("workspace_shows").select("id").eq("id", showId).not("details", "cs", deletedShowMarker).maybeSingle();
  if (show.error || !show.data) return response(404);
  const image = await request.blob();
  if (image.size < 1 || image.size > limit) return response(413);
  const { error } = await db.storage.from(showPhotosBucket).upload(`${showId}/${photoId}`, image, {
    contentType: type,
    upsert: true,
  });
  if (error) return response(502);
  const stillActive = await db.from("workspace_shows").select("id")
    .eq("id", showId).not("details", "cs", deletedShowMarker).maybeSingle();
  if (stillActive.error) return response(502);
  if (!stillActive.data) {
    const { error: cleanupError } = await db.storage.from(showPhotosBucket).remove([`${showId}/${photoId}`]);
    return response(cleanupError ? 502 : 404);
  }
  return response(201);
}
