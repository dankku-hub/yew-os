"use client";

import { Popover } from "@base-ui/react/popover";
import { Copy, Phone } from "lucide-react";
import { useState } from "react";

export function RosterPerson({ name, phone }: { name: string; phone?: string }) {
  const [message, setMessage] = useState("");
  const number = phone?.replace(/[\s().-]/g, "") ?? "";
  const dial = /^\+?\d{3,15}$/.test(number) ? number : "";

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(dial);
      setMessage("Copied");
    } catch {
      setMessage("Select the number to copy it.");
    }
  }

  return <Popover.Root onOpenChange={() => setMessage("")}>
    <Popover.Trigger className="show-roster-person" aria-label={`Contact ${name}`}>{name}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner sideOffset={6} className="show-roster-popover-positioner">
        <Popover.Popup className="show-roster-popover">
          <Popover.Title className="show-roster-title">{name}</Popover.Title>
          {dial ? <>
            <p className="show-roster-number">{phone}</p>
            <div className="show-roster-phone-actions">
              <a className="btn btn-small" href={`tel:${dial}`}><Phone size={12} aria-hidden="true" /> Call</a>
              <button className="btn btn-small" type="button" onClick={copyPhone}><Copy size={12} aria-hidden="true" /> Copy</button>
            </div>
            <span className="show-roster-copy-status" role="status">{message}</span>
          </> : <p className="show-roster-number">No phone number on file.</p>}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>;
}
