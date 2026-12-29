"use client";

import { useEffect, useState } from "react";
import { googleMapLocationName, googleMapPlaceLink } from "./map-location";

export function ShowLocation({ url, name, fallback, label, resolveName = true }: { url: string; name: string; fallback?: string; label: string; resolveName?: boolean }) {
  const [resolution, setResolution] = useState<{ url: string; name: string; fromPlaces: boolean } | null>(null);
  const customName = name?.trim() !== url ? name?.trim() : "";
  const placeLink = customName || !resolveName ? null : googleMapPlaceLink(url);
  useEffect(() => {
    if (!placeLink) return;
    const controller = new AbortController();
    fetch(`/api/map-location?url=${encodeURIComponent(placeLink)}`, { signal: controller.signal, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((result: { name?: string; source?: string } | null) => {
        if (result?.name && !controller.signal.aborted) {
          setResolution({ url: placeLink, name: result.name, fromPlaces: result.source === "google-places" });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [placeLink]);
  if (!url) return customName ? <span className="show-location-name">{customName}</span> : <span className="show-unset">-</span>;
  const resolved = resolution?.url === placeLink ? resolution : null;
  const location = customName || resolved?.name || (resolveName ? googleMapLocationName(url) : null) || fallback;
  return <>
    <a className="show-location-name" href={url} title={location || undefined} target="_blank" rel="noreferrer">{location || `Open ${label} map`} <span aria-hidden="true">↗</span></a>
    {resolved?.fromPlaces && <span className="show-map-attribution" translate="no">Google Maps</span>}
  </>;
}

