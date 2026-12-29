import { googleMapPlaceLink } from "@/features/admin/map-location";
import { resolveMapLocation } from "@/features/admin/resolve-map-location";

export async function GET(request: Request) {
  const input = new URL(request.url).searchParams.get("url") ?? "";
  if (input.length > 2048 || !googleMapPlaceLink(input)) return Response.json({ name: null }, { status: 400 });
  return Response.json(await resolveMapLocation(input), { headers: { "Cache-Control": "no-store" } });
}
