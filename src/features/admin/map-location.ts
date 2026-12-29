const coordinates = /^(?:loc:|@)?[+-]?\d{1,3}(?:\.\d+)?(?:\s*,\s*|\s+)[+-]?\d{1,3}(?:\.\d+)?$/i;
const plusCode = /^[23456789CFGHJMPQRVWX]{2,8}\+\s*[23456789CFGHJMPQRVWX]{2,7}(?:\b|$)/i;
const mapsHosts = /^(?:www\.|maps\.)?google\.(?:com|co\.th|[a-z]{2}|(?:co|com)\.[a-z]{2})$/;

function stripStreetAddress(label: string): string {
  return label.replace(/,\s*\d[\d/-]*\s+[^,]+,\s*.+$/, "");
}

export function googleMapLocationName(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!mapsHosts.test(url.hostname)) return null;
    const path = url.hostname.startsWith("maps.") ? url.pathname : url.pathname.replace(/^\/maps(?=\/|$)/, "");
    if (!url.hostname.startsWith("maps.") && !/^\/maps(?:\/|$)/.test(url.pathname)) return null;
    const place = path.match(/^\/(?:maps\/)?place\/([^/@][^/]*)/)?.[1];
    const search = path.match(/^\/(?:maps\/)?search\/([^/@][^/]*)/)?.[1];
    const decode = (segment: string) => decodeURIComponent(segment.replace(/\+/g, " "));
    // Mobile shares can include a numbered street address after the place name.
    const placeName = place && stripStreetAddress(decode(place));
    let query = url.searchParams.get("query") ?? url.searchParams.get("q");
    // A mobile place link can encode its label in q and identify the listing with ftid.
    if (query && /^0x[\da-f]+:0x[\da-f]+$/i.test(url.searchParams.get("ftid") ?? "")) {
      const label = stripStreetAddress(query);
      query = label === query && url.searchParams.get("gl")?.toLowerCase() === "th"
        ? label.replace(/,\s*[^,]+,\s*[^,]+,\s*[^,]+\s+\d{5}(?:,\s*Thailand)?$/i, "")
        : label;
    }
    const candidates = [
      placeName,
      query,
      search && decode(search),
    ];
    for (const candidate of candidates) {
      const name = candidate?.trim();
      if (name && !coordinates.test(name) && !plusCode.test(name) && !/^(?:ChIJ[\w-]+|place_id:.*|0x[\da-f]+:0x[\da-f]+|data=.*)$/i.test(name)) return name;
    }
    return null;
  } catch {
    return null;
  }
}

export function googleMapShortLink(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const shortPath = url.hostname === "maps.app.goo.gl" && /^\/[a-z\d]+\/?$/i.test(url.pathname);
    const legacyPath = url.hostname === "goo.gl" && /^\/maps\/[a-z\d]+\/?$/i.test(url.pathname);
    return shortPath || legacyPath ? url.origin + url.pathname.replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

export function googleMapPlaceLink(value: string): string | null {
  const shortLink = googleMapShortLink(value);
  if (shortLink) return shortLink;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !mapsHosts.test(url.hostname) || url.username || url.password || url.port) return null;
    const path = url.hostname.startsWith("maps.") ? url.pathname : url.pathname.replace(/^\/maps(?=\/|$)/, "");
    if (!url.hostname.startsWith("maps.") && !/^\/maps(?:\/|$)/.test(url.pathname)) return null;
    const placeId = url.searchParams.get("query_place_id") ?? url.searchParams.get("q")?.match(/^place_id:([A-Za-z0-9_-]+)$/)?.[1];
    if (path.startsWith("/place/") || placeId || url.searchParams.has("ftid") || url.searchParams.has("cid")) {
      return url.origin + url.pathname + url.search;
    }
  } catch {
    return null;
  }
  return null;
}
