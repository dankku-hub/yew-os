"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Contact, Show } from "@/features/demo/model";
import { LEGACY_STORAGE_KEY, useDemo } from "@/features/demo/demo-provider";

function localRows<T>(key: "shows" | "contacts"): T[] {
  try {
    const rows = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) ?? "{}")[key];
    return Array.isArray(rows) ? rows.filter((row) => row && typeof row.id === "string" && typeof row.name === "string") : [];
  } catch {
    return [];
  }
}

export function LegacyImport() {
  const router = useRouter();
  const { state } = useDemo();
  const [showFilter, setShowFilter] = useState("");
  const [shows, setShows] = useState<Show[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactMessage, setContactMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShows(localRows<Show>("shows"));
      setContacts(localRows<Contact>("contacts"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function importShows(form: FormData) {
    const selected = new Set(form.getAll("show"));
    if (!selected.size) { setMessage("Select the shows to import."); return; }
    let imported = 0;
    let skipped = 0;
    let failed = 0;
    setBusy(true);
    for (const show of shows.filter((row) => selected.has(row.id))) {
      try {
        const legacy = show as Partial<Show> & { description?: string };
        const response = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "import", data: {
            time: "", soundCheckTime: "", venueMapUrl: "", venueMapName: "",
            hotelMapUrl: "", hotelMapName: "", venue: "", city: "", organizer: "",
            projectId: "", fee: 0, expenses: 0, setlist: [], members: [], documents: [],
            ...legacy,
            status: String(legacy.status) === "Pending" ? "To Be Confirmed" : legacy.status,
            notes: legacy.notes ?? legacy.description ?? "",
            showType: legacy.showType ?? null,
            durationMinutes: legacy.durationMinutes ?? null,
            photoIds: legacy.photoIds ?? [],
          } }),
        });
        if (!response.ok) { failed++; continue; }
        if ((await response.json()).saved) imported++;
        else skipped++;
      } catch {
        failed++;
      }
    }
    setMessage(`Imported ${imported}, already present ${skipped}, failed ${failed}.`);
    setBusy(false);
    if (imported) router.refresh();
  }

  async function importContacts(form: FormData) {
    const selected = new Set(form.getAll("contact"));
    const rows = contacts.filter(({ id }) => selected.has(id))
      .map(({ id, name, roles }) => ({ id, name, roles: roles ?? [] }));
    if (!rows.length) { setContactMessage("Select the contacts to import."); return; }
    setBusy(true);
    let saved = 0;
    try {
      for (let offset = 0; offset < rows.length; offset += 500) {
        const response = await fetch("/api/workspace", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "import-contacts", data: rows.slice(offset, offset + 500) }),
        });
        if (!response.ok) throw new Error("Contact import failed");
        saved += (await response.json()).saved;
      }
      setContactMessage(`Imported ${saved} contacts. Existing contacts were kept.`);
    } catch {
      setContactMessage(`Imported ${saved} contacts before an error. Try again to finish importing.`);
    } finally {
      setBusy(false);
      if (saved) router.refresh();
    }
  }

  const selectedShow = state.shows.find(({ id }) => id === showFilter);
  const currentIds = new Set(state.contacts.map(({ id }) => id));
  const missingIds = new Set(selectedShow?.members.filter((id) => !currentIds.has(id)));
  const available = selectedShow ? contacts.filter(({ id }) => missingIds.has(id)) : contacts;

  return <>
    <section className="card card-pad" id="legacy-contacts">
      <h2>Import team contacts from this browser</h2>
      <p>Import names and position tags using their original IDs to restore existing show assignments.</p>
      {contacts.length > 0 && <label className="field">Find missing contacts for show
        <select className="select" value={showFilter} onChange={(event) => setShowFilter(event.target.value)}>
          <option value="">All legacy contacts</option>
          {state.shows.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
      {selectedShow && <p role="status">{available.length} matching legacy contacts.</p>}
      {available.length ? <form action={importContacts} key={showFilter}><fieldset disabled={busy}>
        {available.map(({ id, name }) => <div key={id}><label>
          <input name="contact" value={id} type="checkbox" defaultChecked /> {name}
        </label></div>)}
        <button className="btn">Import selected contacts</button>
      </fieldset></form> : <p>{contacts.length ? "No missing contact IDs match this show." : "No legacy contacts found. Open this page in the browser that held the original Contact Database."}</p>}
      {contactMessage && <p role="status">{contactMessage}</p>}
    </section>
    {shows.length > 0 && <section className="card card-pad">
    <h2>Import shows from this browser</h2>
    <p>Choose the existing shows to add to the workspace.</p>
    <form action={importShows}>
      <fieldset disabled={busy}>
        {shows.map((show) => <div key={show.id}><label>
          <input name="show" value={show.id} type="checkbox" /> {show.name} ({show.date})
        </label></div>)}
        <button className="btn">{busy ? "Importing…" : "Import selected shows"}</button>
      </fieldset>
    </form>
    {message && <p role="status">{message}</p>}
  </section>}
  </>;
}
