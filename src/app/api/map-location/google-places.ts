type ResolvedMapsUrls = { entities?: { place?: string }[] };
type PlaceDetails = { displayName?: { text?: string } };

async function resolvePlace(mapsUrl: string, headers: HeadersInit, signal: AbortSignal) {
  const { searchParams } = new URL(mapsUrl);
  const placeId = searchParams.get("query_place_id") ?? searchParams.get("q")?.match(/^place_id:([A-Za-z0-9_-]+)$/)?.[1];
  if (placeId && /^[A-Za-z0-9_-]+$/.test(placeId)) return `places/${placeId}`;

  const resolution = await fetch("https://mapstools.googleapis.com/v1:resolveMapsUrls", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ urls: [mapsUrl] }),
    cache: "no-store",
    redirect: "error",
    signal,
  });
  if (!resolution.ok) return null;
  const { entities } = await resolution.json() as ResolvedMapsUrls;
  return entities?.[0]?.place;
}

export async function googlePlacesDisplayName(mapsUrl: string, apiKey: string): Promise<string | null> {
  const signal = AbortSignal.timeout(5000);
  const headers = { "X-Goog-Api-Key": apiKey };
  try {
    const place = await resolvePlace(mapsUrl, headers, signal);
    if (!place || !/^places\/[A-Za-z0-9_-]+$/.test(place)) return null;

    const details = await fetch(`https://places.googleapis.com/v1/${place}`, {
      headers: { ...headers, "X-Goog-FieldMask": "displayName" },
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (!details.ok) return null;
    const { displayName } = await details.json() as PlaceDetails;
    return displayName?.text?.trim() || null;
  } catch {
    return null;
  }
}
