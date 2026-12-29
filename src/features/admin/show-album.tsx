import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, ImagePlus, Trash2, X } from "lucide-react";
import { useDemo } from "@/features/demo/demo-provider";
import { showPhotoUrl } from "@/features/workspace/photo-url";
import type { Show } from "@/features/demo/model";
import { deleteShowPhotos, getShowPhotos, saveShowPhotos, type ShowPhotoRecord } from "@/features/demo/show-photo-store";

type AlbumPhoto = Pick<ShowPhotoRecord, "id" | "name"> & { url: string };

export async function sharePhoto(photo: ShowPhotoRecord) {
  const result = await fetch(showPhotoUrl(photo.showId, photo.id), { method: "POST", body: photo.blob });
  if (!result.ok) throw new Error("Could not upload show image");
}

type AlbumSource = Pick<Show, "id" | "photoIds">;

function useShowPhotos({ id: showId, photoIds }: AlbumSource, source: "local" | "shared" | "both") {
  const [photos, setPhotos] = useState<AlbumPhoto[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const urls: string[] = [];
    async function load() {
      const local = source === "shared" ? [] : await getShowPhotos(photoIds).catch(() => []);
      const records = await Promise.all(photoIds.map(async (id, index) => {
        const photo = local.find((record) => record.id === id);
        if (photo) return photo;
        if (source === "local") return null;
        try {
          const response = await fetch(showPhotoUrl(showId, id), { signal: controller.signal });
          return response.ok ? { id, name: `Show image ${index + 1}`, blob: await response.blob() } : null;
        } catch { return null; }
      }));
      if (controller.signal.aborted) return;
      setPhotos(records.flatMap((record) => {
        if (!record) return [];
        const url = URL.createObjectURL(record.blob);
        urls.push(url);
        return [{ id: record.id, name: record.name, url }];
      }));
    }
    void load();
    return () => { controller.abort(); urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [photoIds, showId, source]);
  return photos;
}

export function SharedReadOnlyAlbum({ show }: { show: AlbumSource }) {
  const photos = useShowPhotos(show, "shared");
  return <AlbumLayout photos={photos} count={photos.length}
    empty={show.photoIds.length ? "No shared images available." : "No images added."} />;
}

export function ShowAlbum({ show }: { show: Show }) {
  const { updateShow, connected } = useDemo();
  const photos = useShowPhotos(show, connected ? "both" : "local");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length || busy) return;
    setError("");
    setMessage("");
    if (show.photoIds.length + files.length > 10) {
      setError("A show can have up to 10 images.");
      return;
    }
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (files.some((file) => !allowed.has(file.type) || file.size > 10 * 1024 * 1024 || file.size === 0)) {
      setError("Use a JPG, PNG, or WebP image smaller than 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const records = await saveShowPhotos(show.id, files);
      if (connected) await Promise.all(records.map(sharePhoto));
      if (!await updateShow(show.id, { photoIds: [...show.photoIds, ...records.map((record) => record.id)] })) {
        await deleteShowPhotos(records.map((record) => record.id));
        throw new Error("Could not save image references");
      }
      setMessage(`${records.length} image${records.length === 1 ? "" : "s"} saved.`);
    } catch {
      setError("Images could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function shareLegacyPhotos() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const local = await getShowPhotos(show.photoIds);
      if (!local.length) { setMessage("No images from this browser to sync."); return; }
      const uploads = await Promise.allSettled(local.map(sharePhoto));
      const failed = uploads.filter(({ status }) => status === "rejected").length;
      setMessage(`${uploads.length - failed} images synced${failed ? `, ${failed} failed` : ""}.`);
    } catch {
      setError("Could not sync images from this browser.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(photo: AlbumPhoto) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!await updateShow(show.id, { photoIds: show.photoIds.filter((id) => id !== photo.id) })) return;
      await deleteShowPhotos([photo.id]);
      setMessage("Image removed.");
    } catch {
      setError("Could not remove this image. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <AlbumLayout photos={photos} count={show.photoIds.length} remove={(photo) => void remove(photo)}
    busy={busy} empty="No images added. Add up to 10 JPG, PNG, or WebP files (10 MB each)."
    actions={<>
      {connected && show.photoIds.length > 0 && <button className="btn btn-small" type="button"
        disabled={busy} onClick={() => void shareLegacyPhotos()}>Sync images from this browser</button>}
      <label className={`btn btn-small ${busy || show.photoIds.length >= 10 ? "is-disabled" : ""}`}>
        <ImagePlus size={14} /> {busy ? "Saving…" : "Add images"}
        <input aria-label="Add show images" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || show.photoIds.length >= 10} onChange={upload} />
      </label>
    </>} feedback={<>
    {error && <div role="alert" className="notice notice-error">{error}</div>}
    {message && <p role="status" className="card-meta">{message}</p>}
    </>} />;
}

function AlbumLayout({ photos, count, actions, feedback, remove, busy, empty }: {
  photos: AlbumPhoto[]; count: number; actions?: React.ReactNode; feedback?: React.ReactNode;
  remove?: (photo: AlbumPhoto) => void; busy?: boolean; empty: string;
}) {
  const [selectedId, setSelectedId] = useState("");
  const viewer = useRef<HTMLDialogElement>(null);
  const activePhoto = photos.find((photo) => photo.id === selectedId) ?? photos[0];
  return <section className="card card-pad show-photos">
    <div className="show-section-heading">
      <div><h2 className="card-title">Show images</h2><div className="card-meta">{count} of 10</div></div>
      {actions}
    </div>
    {feedback}
    {activePhoto ? <>
      <div className={`album-layout ${photos.length === 1 ? "album-single" : ""}`}>
        <figure className="album-cover">
          <button className="album-image-button" type="button" aria-label={`Open ${activePhoto.name}`} onClick={() => viewer.current?.showModal()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Local object URL from IndexedDB. */}
            <img src={activePhoto.url} alt={activePhoto.name} />
          </button>
          <figcaption><span>{activePhoto.name}</span>{remove && <button type="button" className="btn btn-small btn-quiet" disabled={busy} aria-label={`Remove ${activePhoto.name}`} onClick={() => remove(activePhoto)}><Trash2 size={14} /></button>}</figcaption>
        </figure>
        {photos.length > 1 && <div className="album-previews" aria-label="Photo previews">
          {photos.map((photo) => <button type="button" className="album-image-button" key={photo.id} aria-pressed={photo.id === activePhoto.id} aria-label={`Preview ${photo.name}`} onClick={() => setSelectedId(photo.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Local object URL from IndexedDB. */}
            <img src={photo.url} alt="" />
          </button>)}
        </div>}
      </div>
      <dialog ref={viewer} className="album-viewer" aria-label={activePhoto.name} onClick={(event) => { if (event.target === event.currentTarget) viewer.current?.close(); }}>
        <div className="album-viewer-body">
          <div className="show-section-heading">
            <strong>{activePhoto.name}</strong>
            <div className="toolbar-left">
              <a className="btn btn-small" href={activePhoto.url} download={activePhoto.name}><Download size={15} /> Save image</a>
              <button className="btn icon-btn" type="button" aria-label="Close image" onClick={() => viewer.current?.close()}><X size={17} /></button>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- Local object URL from IndexedDB. */}
          <img src={activePhoto.url} alt={activePhoto.name} />
        </div>
      </dialog>
    </> : <div className="empty">{empty}</div>}
  </section>;
}
