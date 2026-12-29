import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil } from "lucide-react";

export function EditableSettingOption({ label, value, numeric, children, actions, onSave }: {
  label: string;
  value: string;
  numeric?: boolean;
  children: ReactNode;
  actions: ReactNode;
  onSave: (value: string) => string | void;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  function close() {
    setEditing(false);
    setError("");
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get("value") ?? "").trim();
    const issue = next ? onSave(next) : "Enter a name.";
    if (issue) setError(issue);
    else close();
  }

  return <div className="settings-option">
    {editing ? <form className="settings-edit-option" onSubmit={save} onKeyDown={(event) => {
      if (event.key === "Escape") close();
    }}>
      <input autoFocus className="input" name="value" aria-label={`Edit ${label}`} defaultValue={value} required
        type={numeric ? "number" : "text"} min={numeric ? 1 : undefined} step={numeric ? 1 : undefined}
        aria-invalid={Boolean(error)} onInput={() => setError("")} />
      <button type="submit" className="btn btn-primary btn-small">Save</button>
      <button type="button" className="btn btn-small" onClick={close}>Cancel</button>
      {error && <span className="settings-edit-error" role="alert">{error}</span>}
    </form> : <>
      {children}
      <div className="option-actions">
        <button type="button" className="btn btn-quiet admin-icon" aria-label={`Edit ${label}`} title={`Edit ${label}`} onClick={() => setEditing(true)}>
          <Pencil size={14} aria-hidden="true" />
        </button>
        {actions}
      </div>
    </>}
  </div>;
}
