"use client";

import { useState } from "react";
import { sharePhoto } from "@/features/admin/show-album";
import { useDemo } from "@/features/demo/demo-provider";
import { getShowPhotos } from "@/features/demo/show-photo-store";

export function SyncShowImages() {
  const { state, ready } = useDemo();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function sync() {
    setBusy(true);
    setMessage("");
    try {
      const assigned = new Map(state.shows.flatMap((show) =>
        show.photoIds.map((photoId) => [photoId, show.id] as const)));
      const files = (await getShowPhotos([...assigned.keys()]))
        .filter((photo) => assigned.get(photo.id) === photo.showId);
      let saved = 0;
      for (const file of files) {
        try { await sharePhoto(file); saved++; } catch { /* Continue syncing other shows. */ }
      }
      setMessage(files.length ? `${saved} of ${files.length} images synced from this browser.`
        : "No show images were found in this browser.");
    } catch {
      setMessage("Could not read the show images in this browser.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="toolbar-left">
    <button type="button" className="btn" disabled={busy || !ready} onClick={() => void sync()}>
      {busy ? "Syncing images…" : "Sync all show images from this browser"}
    </button>
    {message && <span role="status">{message}</span>}
  </div>;
}
