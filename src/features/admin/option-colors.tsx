import { useId, useRef } from "react";
import { Check, Palette, X } from "lucide-react";
import type { ColorOptionGroup, WorkspaceOptions } from "@/features/demo/model";

const palette = [
  ["Rose", "#973653"], ["Brick", "#994239"], ["Copper", "#874A2E"],
  ["Ochre", "#75541F"], ["Olive", "#535C2A"], ["Fern", "#3A693D"],
  ["Teal", "#27685D"], ["Petrol", "#2B5E70"], ["Cobalt", "#355994"],
  ["Indigo", "#474C8F"], ["Plum", "#754A87"], ["Slate", "#575B67"],
] as const;

export function paletteColor(index: number) {
  return palette[index % palette.length][1];
}

export function optionColor(options: WorkspaceOptions, group: ColorOptionGroup, key: string) {
  return options.optionColors?.[group]?.[key];
}

export function withOptionColor(options: WorkspaceOptions, group: ColorOptionGroup, key: string, color?: string): WorkspaceOptions {
  const colors = { ...options.optionColors?.[group] };
  if (color) colors[key] = color;
  else delete colors[key];
  return { ...options, optionColors: { ...options.optionColors, [group]: colors } };
}

export function moveOptionColor(options: WorkspaceOptions, group: ColorOptionGroup, from: string, to: string) {
  const color = optionColor(options, group, from);
  return withOptionColor(withOptionColor(options, group, from), group, to, color);
}

export function ColorSwatch({ color }: { color?: string }) {
  return color ? <span aria-hidden="true" className="option-color-dot" style={{ backgroundColor: color }} /> : null;
}

export function OptionColorPicker({ label, value, onChange }: { label: string; value?: string; onChange: (color: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return <>
    <button type="button" className="btn btn-quiet admin-icon" aria-label={`Choose color for ${label}`}
      title={`Choose color for ${label}`} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      {value ? <ColorSwatch color={value} /> : <Palette size={15} aria-hidden="true" />}
    </button>
    <dialog ref={dialog} className="option-palette" aria-labelledby={titleId} onClick={(event) => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <div className="option-palette-body">
        <div className="show-section-heading">
          <h3 className="card-title" id={titleId}>Choose color · {label}</h3>
          <button type="button" className="btn btn-quiet admin-icon" aria-label="Close colors" onClick={() => dialog.current?.close()}><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="option-palette-grid">
          {palette.map(([name, color]) => <button key={color} type="button" aria-pressed={color === value} className="option-palette-choice"
            onClick={() => { onChange(color); dialog.current?.close(); }}>
            <span className="option-palette-swatch" style={{ backgroundColor: color }}>{color === value && <Check size={16} aria-hidden="true" />}</span>
            <span>{name}</span>
          </button>)}
        </div>
      </div>
    </dialog>
  </>;
}
