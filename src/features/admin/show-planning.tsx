import { teamFieldLabels } from "@/features/workspace/fields";
import { useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Copy, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useDemo } from "@/features/demo/demo-provider";
import type { SetlistEntry, Show, ShowType, Song } from "@/features/demo/model";
import { EditableSettingOption } from "./editable-setting-option";
import { ColorSwatch, OptionColorPicker, paletteColor } from "./option-colors";

import { formatMinutes, formatSetlistText } from "@/features/workspace/setlist-text";
export { formatMinutes };

export function ShowTypeLabel({ type }: { type: ShowType }) {
  return <span className="show-type-label"><ColorSwatch color={type.color} /><span>{type.name}</span></span>;
}

const clockPattern = "(?:[01][0-9]|2[0-3]):[0-5][0-9]";

function splitTimeRange(value = "") {
  const compact = value.trim().replace(/[–—]/g, "-").replace(/\s+/g, "");
  const range = compact.match(/^(\d{1,2}):?(\d{2})-?(\d{1,2}):?(\d{2})$/);
  if (range) return [`${range[1].padStart(2, "0")}:${range[2]}`, `${range[3].padStart(2, "0")}:${range[4]}`];
  const [start, end = ""] = compact.split("-", 2);
  const padHour = (part: string) => part.replace(/^(\d):/, "0$1:");
  return [padHour(start), padHour(end)];
}

function TimeRangeField({ name, label, initial }: { name: string; label: string; initial?: string }) {
  const [initialStart, initialEnd] = splitTimeRange(initial);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const changed = start !== initialStart || end !== initialEnd;

  return <fieldset className="show-time-range">
    <legend>{label}</legend>
    <div className="show-time-inputs">
      <label className="field">Start
        <input name={`${name}Start`} aria-label={`${label} start`} className="input" defaultValue={initialStart}
          placeholder="19:00" autoComplete="off" inputMode="numeric" pattern={changed ? clockPattern : undefined}
          required={changed && Boolean(end)} onInput={(event) => { maskTime(event); setStart(event.currentTarget.value); }} />
      </label>
      <span aria-hidden="true">–</span>
      <label className="field">End
        <input name={`${name}End`} aria-label={`${label} end`} className="input" defaultValue={initialEnd}
          placeholder="20:00" autoComplete="off" inputMode="numeric" pattern={changed ? clockPattern : undefined}
          required={changed && Boolean(start)} onInput={(event) => { maskTime(event); setEnd(event.currentTarget.value); }} />
      </label>
    </div>
  </fieldset>;
}

function readTimeRange(data: FormData, name: string, initial?: string) {
  const start = String(data.get(`${name}Start`) ?? "");
  const end = String(data.get(`${name}End`) ?? "");
  const [initialStart, initialEnd] = splitTimeRange(initial);
  if (start === initialStart && end === initialEnd) return initial ?? "";
  return start || end ? `${start}-${end}` : "";
}

function formatSongTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function maskTime(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const raw = input.value;
  const caret = input.selectionStart ?? raw.length;
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  const deleting = event.nativeEvent instanceof InputEvent && event.nativeEvent.inputType.startsWith("delete");

  const separator = digits.length > 2 || (digits.length === 2 && (!deleting || raw.includes(":")));
  const formatted = separator ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  if (raw === formatted) return;
  const beforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
  let passed = 0;
  let nextCaret = 0;
  while (nextCaret < formatted.length) {
    const isDigit = /\d/.test(formatted[nextCaret]);
    if (isDigit && passed >= beforeCaret) break;
    if (isDigit) passed++;
    nextCaret++;
  }
  input.value = formatted;
  input.setSelectionRange(nextCaret, nextCaret);
}

export function ShowPlanningFields({ show, types, durations = [], section }: { show?: Show; types: ShowType[]; durations?: number[]; section: "information" | "details" }) {
  const durationOptions = [...new Set(show?.durationMinutes == null ? durations : [...durations, show.durationMinutes])].sort((a, b) => a - b);
  if (section === "information") return <>
    <div className="field">
      <label htmlFor="showType">Show type</label>
      <select id="showType" name="showType" className="select" defaultValue={show?.showType?.name ?? ""}>
        <option value="">Select a type</option>
        {types.map((type) => <option key={type.name}>{type.name}</option>)}
        {show?.showType && !types.some((type) => type.name === show.showType?.name) && <option>{show.showType.name}</option>}
      </select>
    </div>
    <div className="field">
      <label htmlFor="durationMinutes">Show duration</label>
      <select id="durationMinutes" name="durationMinutes" className="select" defaultValue={show?.durationMinutes ?? ""}>
        <option value="">Select minutes</option>
        {durationOptions.map((duration) => <option key={duration} value={duration}>{formatMinutes(duration)}</option>)}
      </select>
    </div>
  </>;

  return <>
    <TimeRangeField name="time" label="Show time" initial={show?.time} />
    <TimeRangeField name="soundCheckTime" label={teamFieldLabels.soundCheckTime} initial={show?.soundCheckTime} />
  </>;
}

export function readShowPlanning(data: FormData, types: ShowType[], show?: Show) {
  const typeName = String(data.get("showType") ?? "");
  return {
    showType: types.find((type) => type.name === typeName) ?? (show?.showType?.name === typeName ? show.showType : null),
    durationMinutes: Number(data.get("durationMinutes")) || null,
    time: readTimeRange(data, "time", show?.time),
    soundCheckTime: readTimeRange(data, "soundCheckTime", show?.soundCheckTime),
  };
}

export function hasIncompleteTime(planning: ReturnType<typeof readShowPlanning>, show?: Show) {
  return (["time", "soundCheckTime"] as const).some((key) => {
    const value = planning[key];
    return value && value !== show?.[key] && !new RegExp(`^${clockPattern}-${clockPattern}$`).test(value);
  });
}

export function SettingsDisclosure({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return <section className="card admin-setting">
    <details>
      <summary>
        <div><h3 className="card-title">{title}</h3><span className="card-meta">{summary || "None added"}</span></div>
        <ChevronRight size={16} aria-hidden="true" />
      </summary>
      <div className="admin-setting-body">{children}</div>
    </details>
  </section>;
}

export function ShowSettings({ notify, workspace }: { notify: (message: string) => void; workspace: ReactNode }) {
  const { state: { options, contacts, shows }, saveOptions, saveSong: persistSong, saveError } = useDemo();
  const [songEditor, setSongEditor] = useState<Song | "new" | null>(null);
  const [newTypeColor, setNewTypeColor] = useState<string>();

  function addType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("typeName")).trim();
    if (!name) return;
    if (options.showTypes.some((type) => type.name.toLowerCase() === name.toLowerCase())) {
      notify("That show type already exists.");
      return;
    }
    const usedTypes = [...options.showTypes, ...shows.flatMap((show) => show.showType ? [show.showType] : [])];
    const previous = usedTypes.find((type) => type.name.toLowerCase() === name.toLowerCase());
    const color = newTypeColor ?? previous?.color ?? paletteColor(options.showTypes.length);
    saveOptions({ ...options, showTypes: [...options.showTypes, { name: previous?.name ?? name, color }] });
    setNewTypeColor(undefined);
    event.currentTarget.reset();
  }

  async function saveSong(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("songName")).trim();
    const parts = String(data.get("songDuration")).trim().match(/^(\d{2}):([0-5]\d)$/);
    const duration = parts ? Number(parts[1]) * 60 + Number(parts[2]) : 0;
    const existing = typeof songEditor === "object" ? songEditor : null;
    if (!name) return;
    if (duration <= 0) { notify("Enter a song duration greater than 00:00."); return; }
    if (options.songs.some((song) => song.id !== existing?.id && song.name.toLowerCase() === name.toLowerCase())) {
      notify("That song name already exists.");
      return;
    }
    const song = { id: existing?.id ?? crypto.randomUUID(), name, seconds: duration };
    if (!await persistSong(song)) return;
    setSongEditor(null);
    notify(existing ? "Song updated." : "Song added.");
  }

  return <div className="admin-settings-layout">
    <div className="admin-settings-group" aria-labelledby="show-settings-title" role="group">
    <h2 className="admin-settings-title" id="show-settings-title">Show</h2>
    <SettingsDisclosure title="Show types" summary={options.showTypes.map((type) => type.name).slice(0, 3).join(", ")}>
      <div className="settings-option-list">
        {options.showTypes.map((type) => <EditableSettingOption key={type.name} label={`show type ${type.name}`} value={type.name} onSave={(name) => {
          if (name === type.name) return;
          if (options.showTypes.some((item) => item.name !== type.name && item.name.toLowerCase() === name.toLowerCase())) return "That show type already exists.";
          const showTypes = options.showTypes.map((item) => item.name === type.name ? { ...item, name } : item);
          saveOptions({ ...options, showTypes }, { group: "showTypes", from: type.name, to: name });
        }} actions={<>
          <OptionColorPicker label={`show type ${type.name}`} value={type.color} onChange={(color) => saveOptions({ ...options, showTypes: options.showTypes.map((item) => item.name === type.name ? { ...item, color } : item) })} />
          <button type="button" className="btn btn-small" aria-label={`Remove show type ${type.name}`} onClick={() => saveOptions({ ...options, showTypes: options.showTypes.filter((item) => item.name !== type.name) })}>Remove</button>
        </>}>
          <ShowTypeLabel type={type} />
        </EditableSettingOption>)}
      </div>
      <form className="settings-add-option" onSubmit={addType}>
        <input className="input" name="typeName" aria-label="New show type" placeholder="New show type" required />
        <OptionColorPicker label="new show type" value={newTypeColor} onChange={setNewTypeColor} />
        <button className="btn btn-primary btn-small"><Plus size={14} /> Add</button>
      </form>
    </SettingsDisclosure>
    <SettingsDisclosure title="Show durations" summary={options.showDurations.map(formatMinutes).slice(0, 4).join(", ")}>
      <div className="settings-option-list">
        {options.showDurations.map((minutes) => <EditableSettingOption key={minutes} label={`show duration ${minutes} minutes`} value={String(minutes)} numeric onSave={(value) => {
          const next = Number(value);
          if (next === minutes) return;
          if (!Number.isSafeInteger(next) || next < 1) return "Enter a whole number of minutes.";
          if (options.showDurations.includes(next)) return "That show duration already exists.";
          const showDurations = options.showDurations.map((duration) => duration === minutes ? next : duration).sort((a, b) => a - b);
          saveOptions({ ...options, showDurations });
        }} actions={<button type="button" className="btn btn-small" aria-label={`Remove show duration ${minutes} minutes`}
          onClick={() => saveOptions({ ...options, showDurations: options.showDurations.filter((value) => value !== minutes) })}>Remove</button>}>
          <span>{formatMinutes(minutes)}</span>
        </EditableSettingOption>)}
      </div>
      <form className="settings-add-option" onSubmit={(event) => {
        event.preventDefault();
        const minutes = Number(new FormData(event.currentTarget).get("showMinutes"));
        if (!Number.isSafeInteger(minutes) || minutes < 1 || options.showDurations.includes(minutes)) return;
        saveOptions({ ...options, showDurations: [...options.showDurations, minutes].sort((a, b) => a - b) });
        event.currentTarget.reset();
      }}>
        <input className="input" type="number" min="1" step="1" name="showMinutes" aria-label="New show duration in minutes" placeholder="Minutes" required />
        <button className="btn btn-primary btn-small"><Plus size={14} /> Add</button>
      </form>
    </SettingsDisclosure>
    <SettingsDisclosure title="Default show team" summary={contacts.filter((contact) => options.defaultShowTeam.includes(contact.id)).map((contact) => contact.name).slice(0, 3).join(", ")}>
      <p className="card-meta">Selected contacts are added to each new show.</p>
      <form className="team-picker" key={options.defaultShowTeam.join("|")} onSubmit={(event) => {
        event.preventDefault();
        saveOptions({ ...options, defaultShowTeam: new FormData(event.currentTarget).getAll("contactId").map(String) });
        notify("Default show team saved.");
      }}>
        <div className="settings-option-list">
          {contacts.map((contact) => <label className="team-option" key={contact.id}>
            <input type="checkbox" name="contactId" value={contact.id} defaultChecked={options.defaultShowTeam.includes(contact.id)} />
            {contact.name}<span className="card-meta">{contact.roles.join(", ")}</span>
          </label>)}
        </div>
        <button className="btn btn-primary btn-small">Save default team</button>
      </form>
    </SettingsDisclosure>
    </div>
    <div className="admin-settings-group">
    <section className="card card-pad" id="song-library">
      <div className="show-section-heading">
        <h2 className="admin-settings-title">Song library</h2>
        <button type="button" className="btn btn-small" onClick={() => setSongEditor("new")}><Plus size={14} /> New song</button>
      </div>
      {options.songs.map((song) => <div className="settings-option" key={song.id}>
        <strong>{song.name}</strong><span className="card-meta">{formatSongTime(song.seconds)}</span>
        <div className="option-actions">
          <button type="button" className="btn btn-quiet admin-icon" aria-label={`Edit ${song.name}`} title={`Edit ${song.name}`} onClick={() => setSongEditor(song)}><Pencil size={14} aria-hidden="true" /></button>
        </div>
      </div>)}
      {!options.songs.length && !songEditor && <p className="card-meta">No songs in the library yet.</p>}
      {songEditor && <form className="song-editor" key={songEditor === "new" ? "new" : songEditor.id} onSubmit={saveSong}>
        <label className="field">Song name<input name="songName" className="input" required defaultValue={songEditor === "new" ? "" : songEditor.name} /></label>
        <label className="field">Duration (mm:ss)<input name="songDuration" className="input" placeholder="04:32" inputMode="numeric" pattern="[0-9]{2}:[0-5][0-9]" onInput={(event) => maskTime(event)} required defaultValue={songEditor === "new" ? "" : formatSongTime(songEditor.seconds)} /></label>
        <div className="toolbar-left">
          {saveError && <p role="alert">{saveError}</p>}
          <button type="submit" className="btn btn-primary btn-small">Save song</button>
          <button type="button" className="btn btn-small" onClick={() => setSongEditor(null)}>Cancel</button>
        </div>
      </form>}
    </section>
    {workspace}
    </div>
  </div>;
}

export function ShowSetlist({ show, notify }: { show: Show; notify: (message: string) => void }) {
  const { state: { options }, updateShow } = useDemo();
  return <SharedShowSetlist name={show.name} duration={show.durationMinutes} entries={show.setlist}
    songs={options.songs} onSave={(setlist) => updateShow(show.id, { setlist })} notify={notify} />;
}

export function SharedShowSetlist({ name, duration, entries: savedEntries, songs, onSave, notify }: {
  name: string; duration: number | null; entries: SetlistEntry[]; songs: Song[];
  onSave?: (entries: SetlistEntry[]) => Promise<boolean>; notify?: (message: string) => void;
}) {
  const [draft, setDraft] = useState<SetlistEntry[] | null>(null);
  const [adding, setAdding] = useState(false);
  const editing = draft !== null;
  const entries = draft ?? savedEntries;
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const listRef = useRef<HTMLOListElement>(null);
  const dragRef = useRef<{ id: string; y: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const trackNumbers = new Map(entries.filter((entry) => entry.songId !== null).map((entry, index) => [entry.id, index + 1]));
  const total = entries.reduce((sum, entry) => sum + (entry.songId === null ? 0 : songsById.get(entry.songId)?.seconds ?? 0), 0);
  const difference = duration === null ? null : total - duration * 60;
  async function toggleEditing() {
    if (draft === null) {
      setDraft(savedEntries);
      return;
    }
    if (!onSave || !await onSave(draft)) return;
    setDraft(null);
    setAdding(false);
    clearDrag();
  }

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= entries.length || from === to) return;
    const setlist = [...entries];
    const [entry] = setlist.splice(from, 1);
    setlist.splice(to, 0, entry);
    setDraft(setlist);
  }

  function trackAt(event: PointerEvent<HTMLButtonElement>) {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-track-id]");
    return target && listRef.current?.contains(target) ? target.dataset.trackId : undefined;
  }

  function clearDrag() {
    dragRef.current = null;
    setDropTarget(null);
  }

  function addSong(songId: string) {
    if (!songsById.has(songId)) return;
    setDraft([...entries, { id: crypto.randomUUID(), songId }]);
    setAdding(false);
  }

  async function copySetlist() {
    const tracks = entries.map((entry) => entry.songId === null ? null : songsById.get(entry.songId)?.name ?? "Unavailable song");
    const text = formatSetlistText(name, duration, tracks);
    try {
      await navigator.clipboard.writeText(text);
      notify?.("Song list copied.");
    } catch {
      notify?.("Could not copy the song list.");
    }
  }

  return <section className="card card-pad show-setlist">
    <div className="show-section-heading">
      <div>
        <h2 className="card-title">Song list</h2>
        <p className="card-meta">{name} · {duration === null ? "-" : formatMinutes(duration)}</p>
      </div>
      <div className="setlist-heading-actions">
        <button className="btn btn-small setlist-copy" type="button" aria-label="Copy song list" title="Copy song list"
          disabled={!trackNumbers.size} onClick={copySetlist}><Copy size={14} aria-hidden="true" /></button>
        {onSave && <button className={editing ? "btn btn-primary btn-small" : "btn btn-quiet admin-icon"} type="button"
          aria-label={editing ? undefined : "Edit"} title={editing ? undefined : "Edit song list"} onClick={toggleEditing}>
          {editing ? "Save" : <Pencil size={15} aria-hidden="true" />}
        </button>}
      </div>
    </div>
    {entries.length ? <ol className={editing ? "setlist-rows" : "setlist-rows setlist-compact"} ref={listRef}>
      {entries.map((entry, index) => {
        const space = entry.songId === null;
        const song = entry.songId === null ? undefined : songsById.get(entry.songId);
        const number = trackNumbers.get(entry.id);
        const label = song?.name ?? "Unavailable song";
        const reorderLabel = space ? "Reorder space" : `Reorder track ${number}, ${label}`;
        return <li key={entry.id} data-track-id={entry.id} aria-hidden={space && !editing ? true : undefined}
          className={dropTarget === entry.id ? "setlist-drop-target" : undefined}>
          <div className="setlist-row">
            <div className="setlist-song">
              {editing && <button type="button" className="setlist-grip" aria-label={reorderLabel}
                aria-keyshortcuts="ArrowUp ArrowDown"
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  move(index, index + (event.key === "ArrowUp" ? -1 : 1));
                }}
                onPointerDown={(event) => {
                  if (!event.isPrimary || event.button !== 0) return;
                  dragRef.current = { id: entry.id, y: event.clientY };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  const drag = dragRef.current;
                  if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId) || Math.abs(event.clientY - drag.y) < 4 && !dropTarget) return;
                  const target = trackAt(event);
                  setDropTarget(target && target !== drag.id ? target : null);
                }}
                onPointerUp={(event) => {
                  const drag = dragRef.current;
                  const target = trackAt(event);
                  if (drag && target) move(entries.findIndex((item) => item.id === drag.id), entries.findIndex((item) => item.id === target));
                  clearDrag();
                }}
                onLostPointerCapture={clearDrag}><GripVertical size={15} /></button>}
              {space ? <span className="setlist-space">{editing && "Space"}</span> : <>
                <span className="setlist-number" aria-hidden="true">{number}.</span>
                <span className="setlist-track-name">{label}</span>
              </>}
            </div>
            {song && <span className="card-meta setlist-duration">{formatSongTime(song.seconds)}</span>}
            {editing && <button type="button" className="btn btn-small" aria-label={space ? "Remove space" : `Remove song ${number}`} onClick={() => {
              setDraft(entries.filter((item) => item.id !== entry.id));
            }}><Trash2 size={14} /></button>}
          </div>
        </li>;
      })}
    </ol> : <p className="card-meta setlist-empty">No songs added yet.</p>}
    {editing && <div className="setlist-footer">
      <div className="setlist-add-actions">
        <button className="btn btn-small" type="button" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={15} /> Add song</button>
        <button className="btn btn-small" type="button" onClick={() => setDraft([...entries, { id: crypto.randomUUID(), songId: null }])}><Plus size={15} /> Add space</button>
      </div>
      {adding && (songs.length ? <div className="setlist-picker">
        <select aria-label="Song" className="select" defaultValue="" onChange={(event) => addSong(event.target.value)}>
          <option value="" disabled>Choose from the song library</option>
          {songs.map((song) => <option key={song.id} value={song.id}>{song.name} · {formatSongTime(song.seconds)}</option>)}
        </select>
        <button type="button" className="btn btn-small" onClick={() => setAdding(false)}>Cancel</button>
      </div> : <p className="card-meta">Add songs in <Link className="link-subtle" href="/admin/settings#song-library">Settings → Song library</Link> first.</p>)}
    </div>}
    <div className="setlist-total" aria-live="polite">
      <strong>Total time <span>{formatSongTime(total)}</span></strong>
      {difference !== null && <span>{difference === 0 ? "Matches show duration" : `${formatSongTime(Math.abs(difference))} ${difference > 0 ? "over" : "under"} show duration`}</span>}
    </div>
  </section>;
}
