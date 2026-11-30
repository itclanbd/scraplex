"use client";
/* Form engine: renders any Field[] schema (src/lib/cms/schemas.ts) as an editor. */
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { MediaPicker } from "./MediaLibrary";
import { useCan } from "./perms";
import { emptyObject, emptyValue, type Field } from "@/lib/cms/schemas";
import { useListScrapersQuery } from "@/lib/store/api";

type Obj = Record<string, any>;

const WIDE_TYPES = new Set(["textarea", "html", "code", "list", "object", "strings", "table", "scrapers"]);

/* Read-only mode: inputs are locked and add/move/remove tools hidden, but lists and sections can still be expanded to read. */
const ReadOnlyCtx = createContext(false);
export const useReadOnly = () => useContext(ReadOnlyCtx);
export function ReadOnly({ value, children }: { value: boolean; children: React.ReactNode }) {
  return <ReadOnlyCtx.Provider value={value}>{children}</ReadOnlyCtx.Provider>;
}

export function SchemaForm({ fields, value, onChange }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void }) {
  const v = value || {};
  return (
    <div className="f-grid">
      {fields.map(f => (
        <FieldRow key={f.name} f={f} value={v[f.name]} onChange={nv => onChange({ ...v, [f.name]: nv })} />
      ))}
    </div>
  );
}

function FieldRow({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  const id = useId();
  const wide = f.wide ?? WIDE_TYPES.has(f.type);
  const group = ["list", "object", "strings", "table", "link", "scrapers"].includes(f.type);
  const Label = group ? "span" : "label";
  const ro = useReadOnly();
  return (
    <div className={"f-row" + (wide ? " wide" : "") + (f.type === "boolean" ? " f-bool" : "")}>
      {f.type === "boolean" ? (
        <label className="f-check"><input type="checkbox" checked={!!value} disabled={ro} onChange={e => onChange(e.target.checked)} /> {f.label}</label>
      ) : (
        <Label className="f-label" {...(group ? {} : { htmlFor: id })}>{f.label}</Label>
      )}
      {f.type === "boolean" ? null : ro && f.type !== "list" && f.type !== "object"
        ? <fieldset className="a-fieldset" disabled><FieldInput id={id} f={f} value={value} onChange={onChange} /></fieldset>
        : <FieldInput id={id} f={f} value={value} onChange={onChange} />}
      {f.help ? <small className="f-help">{f.help}</small> : null}
    </div>
  );
}

export function FieldInput({ id, f, value, onChange }: { id?: string; f: Field; value: any; onChange: (v: any) => void }) {
  switch (f.type) {
    case "text": case "url":
      return <input id={id} className="f-in" type="text" value={value ?? ""} placeholder={"placeholder" in f ? f.placeholder : undefined} onChange={e => onChange(e.target.value)} />;
    case "date":
      return <input id={id} className="f-in" type="date" value={(value ?? "").slice(0, 10)} onChange={e => onChange(e.target.value)} />;
    case "number":
      return <NumInput id={id} value={value} onChange={onChange} />;
    case "textarea":
      return <textarea id={id} className="f-in" rows={("rows" in f && f.rows) || 3} value={value ?? ""} onChange={e => onChange(e.target.value)} />;
    case "code":
      return <textarea id={id} className="f-in f-code" rows={("rows" in f && f.rows) || 8} spellCheck={false} value={value ?? ""} onChange={e => onChange(e.target.value)} />;
    case "html":
      return <HtmlInput id={id} rows={("rows" in f && f.rows) || 6} value={value ?? ""} onChange={onChange} />;
    case "select":
      return <select id={id} className="f-in" value={value ?? ""} onChange={e => onChange(e.target.value)}>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
    case "image":
      return <ImageInput id={id} value={value ?? ""} onChange={onChange} />;
    case "link":
      return <LinkInput value={value} onChange={onChange} />;
    case "strings":
      return <StringsInput value={value} onChange={onChange} placeholder={f.placeholder} />;
    case "list":
      return <ListInput f={f} value={value} onChange={onChange} />;
    case "object":
      return <div className="f-object"><SchemaForm fields={f.fields} value={value || emptyObject(f.fields)} onChange={onChange} /></div>;
    case "table":
      return <TableInput value={value} onChange={onChange} />;
    case "scraper":
      return <ScraperSelect id={id} value={value ?? ""} onChange={onChange} />;
    case "scrapers":
      return <ScraperMulti value={value} onChange={onChange} />;
    case "boolean":
      return <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} />;
  }
}

/* ---------- Inputs ---------- */

/** Number field that can be cleared while typing (an empty field reads as 0 only in the saved value). */
export function NumInput({ id, value, onChange, className = "f-in" }: { id?: string; value: any; onChange: (v: number) => void; className?: string }) {
  const [text, setText] = useState(value === undefined || value === null ? "" : String(value));
  useEffect(() => {
    if (text === "" ? Number(value) !== 0 : Number(text) !== Number(value)) setText(value === undefined || value === null ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <input id={id} className={className} type="number" step="any" value={text} onChange={e => { setText(e.target.value); onChange(e.target.value === "" ? 0 : Number(e.target.value)); }} />;
}

function HtmlInput({ id, rows, value, onChange }: { id?: string; rows: number; value: string; onChange: (v: string) => void }) {
  const canMedia = useCan()("media.view");
  const [preview, setPreview] = useState(false);
  const [picking, setPicking] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const insert = (snippet: string) => {
    const el = ta.current; if (!el) { onChange(value + snippet); return; }
    const a = el.selectionStart, b = el.selectionEnd;
    onChange(value.slice(0, a) + snippet + value.slice(b));
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + snippet.length; });
  };
  const wrap = (open: string, close: string) => {
    const el = ta.current; if (!el) return;
    const a = el.selectionStart, b = el.selectionEnd;
    onChange(value.slice(0, a) + open + value.slice(a, b) + close + value.slice(b));
  };
  return (
    <div className="f-html">
      <div className="f-toolbar">
        <button type="button" onClick={() => setPreview(false)} aria-pressed={!preview}>HTML</button>
        <button type="button" onClick={() => setPreview(true)} aria-pressed={preview}>Preview</button>
        {!preview ? (
          <>
            <span className="f-sep" />
            <button type="button" title="Paragraph" onClick={() => wrap("<p>", "</p>")}>¶</button>
            <button type="button" title="Heading" onClick={() => wrap("<h2>", "</h2>")}>H2</button>
            <button type="button" title="Subheading" onClick={() => wrap("<h3>", "</h3>")}>H3</button>
            <button type="button" title="Bold" onClick={() => wrap("<strong>", "</strong>")}><b>B</b></button>
            <button type="button" title="Italic" onClick={() => wrap("<em>", "</em>")}><i>I</i></button>
            <button type="button" title="Link" onClick={() => { const url = prompt("Link address", "https://"); if (url) wrap(`<a href="${url.replace(/"/g, "&quot;")}">`, "</a>"); }}>Link</button>
            <button type="button" title="Bullet list" onClick={() => wrap("<ul>\n  <li>", "</li>\n</ul>")}>• List</button>
            <button type="button" title="Code" onClick={() => wrap("<code>", "</code>")}>{"</>"}</button>
            {canMedia ? <button type="button" title="Insert image" onClick={() => setPicking(true)}>Image</button> : null}
          </>
        ) : null}
      </div>
      {preview
        ? <div className="f-preview" dangerouslySetInnerHTML={{ __html: value }} />
        : <textarea id={id} ref={ta} className="f-in f-code" rows={rows} spellCheck={false} value={value} onChange={e => onChange(e.target.value)} />}
      {picking ? <MediaPicker onClose={() => setPicking(false)} onPick={m => { setPicking(false); insert(`<img src="${m.url}" alt="" loading="lazy">`); }} /> : null}
    </div>
  );
}

function ImageInput({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const canMedia = useCan()("media.view");
  const [picking, setPicking] = useState(false);
  return (
    <div className="f-image">
      <div className="f-thumb">{value ? <img src={value} alt="" /> : <span>No image</span>}</div>
      <div className="f-image-ctl">
        <input id={id} className="f-in" type="text" value={value} placeholder="Image URL or choose from the library" onChange={e => onChange(e.target.value)} />
        <div className="a-actions">
          {canMedia ? <button type="button" className="a-btn sm" onClick={() => setPicking(true)}>Choose…</button> : null}
          {value ? <button type="button" className="a-btn sm ghost" onClick={() => onChange("")}>Remove</button> : null}
        </div>
      </div>
      {picking ? <MediaPicker onClose={() => setPicking(false)} onPick={m => { onChange(m.url); setPicking(false); }} /> : null}
    </div>
  );
}

function LinkInput({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const v = value || { label: "", href: "", style: "plain" };
  const set = (k: string, x: any) => onChange({ ...v, [k]: x });
  return (
    <div className="f-link">
      <input className="f-in" placeholder="Label" value={v.label ?? ""} onChange={e => set("label", e.target.value)} />
      <input className="f-in" placeholder="/page, #section or https://…" value={v.href ?? ""} onChange={e => set("href", e.target.value)} />
      <select className="f-in" value={v.style || "plain"} onChange={e => set("style", e.target.value)} aria-label="Style">
        <option value="mark">Yellow</option><option value="ink">Dark</option><option value="plain">Outline</option>
      </select>
      <label className="f-check"><input type="checkbox" checked={!!v.newTab} onChange={e => set("newTab", e.target.checked)} /> New tab</label>
    </div>
  );
}

const move = <T,>(arr: T[], i: number, d: number) => {
  const j = i + d; if (j < 0 || j >= arr.length) return arr;
  const out = [...arr]; [out[i], out[j]] = [out[j], out[i]]; return out;
};

function ItemTools({ i, n, onMove, onRemove, onCopy }: { i: number; n: number; onMove: (d: number) => void; onRemove: () => void; onCopy?: () => void }) {
  return (
    <span className="f-tools">
      <button type="button" title="Move up" disabled={i === 0} onClick={() => onMove(-1)}>↑</button>
      <button type="button" title="Move down" disabled={i === n - 1} onClick={() => onMove(1)}>↓</button>
      {onCopy ? <button type="button" title="Duplicate" onClick={onCopy}>⧉</button> : null}
      <button type="button" title="Remove" className="danger" onClick={onRemove}>×</button>
    </span>
  );
}

function StringsInput({ value, onChange, placeholder }: { value: any; onChange: (v: string[]) => void; placeholder?: string }) {
  const list: string[] = Array.isArray(value) ? value : [];
  return (
    <div className="f-strings">
      {list.map((s, i) => (
        <div key={i} className="f-string">
          <input className="f-in" value={s} placeholder={placeholder} onChange={e => onChange(list.map((x, k) => (k === i ? e.target.value : x)))} />
          <ItemTools i={i} n={list.length} onMove={d => onChange(move(list, i, d))} onRemove={() => onChange(list.filter((_, k) => k !== i))} />
        </div>
      ))}
      <button type="button" className="a-btn sm" onClick={() => onChange([...list, ""])}>+ Add</button>
    </div>
  );
}

function ListInput({ f, value, onChange }: { f: Extract<Field, { type: "list" }>; value: any; onChange: (v: Obj[]) => void }) {
  const list: Obj[] = Array.isArray(value) ? value : [];
  const ro = useReadOnly();
  const [open, setOpen] = useState<Set<number>>(() => new Set(list.length <= 2 ? list.map((_, i) => i) : []));
  const toggle = (i: number) => setOpen(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const summary = (it: Obj, i: number) => {
    const raw = f.itemLabel ? it[f.itemLabel] : Object.values(it).find(x => typeof x === "string" && x);
    return (typeof raw === "string" || typeof raw === "number") && String(raw).trim() ? String(raw) : `Item ${i + 1}`;
  };
  return (
    <div className="f-list">
      {list.map((it, i) => (
        <div key={i} className={"f-item" + (open.has(i) ? " open" : "")}>
          <div className="f-item-head">
            <button type="button" className="f-item-toggle" onClick={() => toggle(i)} aria-expanded={open.has(i)}>
              <span className="f-caret">▸</span><span className="f-item-title">{summary(it, i)}</span>
            </button>
            {ro ? null : <ItemTools i={i} n={list.length}
              onMove={d => { onChange(move(list, i, d)); setOpen(new Set()); }}
              onCopy={() => onChange([...list.slice(0, i + 1), structuredClone(it), ...list.slice(i + 1)])}
              onRemove={() => { if (confirm(`Remove "${summary(it, i)}"?`)) { onChange(list.filter((_, k) => k !== i)); setOpen(new Set()); } }} />}
          </div>
          {open.has(i) ? <div className="f-item-body"><SchemaForm fields={f.fields} value={it} onChange={nv => onChange(list.map((x, k) => (k === i ? nv : x)))} /></div> : null}
        </div>
      ))}
      {ro ? null : <button type="button" className="a-btn sm" onClick={() => { onChange([...list, emptyObject(f.fields)]); setOpen(s => new Set(s).add(list.length)); }}>+ Add {f.label.toLowerCase().replace(/s$/, "")}</button>}
    </div>
  );
}

function TableInput({ value, onChange }: { value: any; onChange: (v: string[][]) => void }) {
  const rows: string[][] = Array.isArray(value) ? value : [];
  const cols = Math.max(1, ...rows.map(r => r.length));
  const set = (i: number, j: number, v: string) => onChange(rows.map((r, a) => (a === i ? Array.from({ length: cols }, (_, b) => (b === j ? v : r[b] ?? "")) : r)));
  return (
    <div className="f-table">
      <div className="f-table-scroll">
        <table>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {Array.from({ length: cols }, (_, j) => <td key={j}><input className="f-in" value={r[j] ?? ""} onChange={e => set(i, j, e.target.value)} /></td>)}
                <td className="f-tools-cell"><ItemTools i={i} n={rows.length} onMove={d => onChange(move(rows, i, d))} onRemove={() => onChange(rows.filter((_, k) => k !== i))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="a-actions">
        <button type="button" className="a-btn sm" onClick={() => onChange([...rows, Array(cols).fill("")])}>+ Row</button>
        <button type="button" className="a-btn sm" onClick={() => onChange((rows.length ? rows : [[]]).map(r => [...r, ...Array(Math.max(0, cols - r.length)).fill(""), ""]))}>+ Column</button>
        {cols > 1 ? <button type="button" className="a-btn sm ghost" onClick={() => onChange(rows.map(r => r.slice(0, cols - 1)))}>− Last column</button> : null}
      </div>
    </div>
  );
}

function ScraperSelect({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const { data = [] } = useListScrapersQuery();
  return (
    <select id={id} className="f-in" value={value} onChange={e => onChange(e.target.value)}>
      <option value="">None</option>
      {data.map(s => <option key={s.id} value={s.slug}>{s.name}{s.status === "draft" ? " (draft)" : ""}</option>)}
      {value && !data.some(s => s.slug === value) ? <option value={value}>{value} (missing)</option> : null}
    </select>
  );
}

function ScraperMulti({ value, onChange }: { value: any; onChange: (v: string[]) => void }) {
  const { data = [] } = useListScrapersQuery();
  const sel: string[] = Array.isArray(value) ? value : [];
  return (
    <div className="f-multi">
      {data.map(s => (
        <label key={s.id} className="f-check">
          <input type="checkbox" checked={sel.includes(s.slug)} onChange={e => onChange(e.target.checked ? [...sel, s.slug] : sel.filter(x => x !== s.slug))} /> {s.name}
        </label>
      ))}
    </div>
  );
}

export { emptyValue };
