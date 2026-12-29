import { googleMapLocationName, googleMapPlaceLink, googleMapShortLink } from "@/features/admin/map-location";
import { googlePlacesDisplayName } from "@/app/api/map-location/google-places";

function allowedRedirect(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port
      && (Boolean(googleMapShortLink(value)) || ["www.google.com", "maps.google.com", "google.com", "www.google.co.th", "maps.google.co.th", "google.co.th"].includes(url.hostname));
  } catch {
    return false;
  }
}

export async function resolveMapLocation(input: string): Promise<{ name: string | null; source?: string }> {
  const placeLink = googleMapPlaceLink(input);
  if (input.length > 2048 || !placeLink) return { name: null };

  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (apiKey) {
    const name = await googlePlacesDisplayName(placeLink, apiKey);
    if (name) return { name, source: "google-places" };
  }

  const shortLink = googleMapShortLink(placeLink);
  if (!shortLink) return { name: googleMapLocationName(placeLink) };

  let current: string = shortLink;
  const signal = AbortSignal.timeout(5000);
  try {
    for (let step = 0; step < 5; step++) {
      if (!allowedRedirect(current)) break;
      const name = googleMapLocationName(current);
      if (name) return { name };
      const response = await fetch(googleMapShortLink(current) ?? current, { redirect: "manual", signal });
      await response.body?.cancel();
      if (response.status < 300 || response.status >= 400) break;
      const location = response.headers.get("location");
      if (!location) break;
      current = new URL(location, current).toString();
    }
  } catch {
    // Some Maps links cannot be expanded; the saved name remains available.
  }
  return { name: null };
}
