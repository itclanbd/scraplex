"use client";
import { useState } from "react";
import { Modal } from "./ui";
import { SchemaForm, useReadOnly } from "./fields";
import { SECTION_TYPES, emptyObject, type Field } from "@/lib/cms/schemas";
import { uid } from "@/lib/util";
import type { Section } from "@/lib/types";

const COMMON: Field[] = [
  { name: "anchor", label: "Anchor id", type: "text", help: "Optional. 'pricing' lets you link to #pricing. Lowercase letters, numbers, dashes." },
  { name: "tip", label: "Lex's tip while this section is on screen", type: "object", help: "When any section on a page has a tip, Lex follows the sections instead of showing the page tip.", fields: [
    { name: "text", label: "Text", type: "text", wide: true },
    { name: "label", label: "Link label", type: "text" },
    { name: "href", label: "Link", type: "url" },
  ] },
];

function summary(s: Section) {
  const d = s.data || {};
  return d.title || d.say || d.eyebrow || (d.use_default ? "Site-wide band" : "") || "";
}

export function SectionsEditor({ sections, onChange }: { sections: Section[]; onChange: (s: Section[]) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const ro = useReadOnly();

  const update = (i: number, s: Section) => onChange(sections.map((x, k) => (k === i ? s : x)));
  const move = (i: number, d: number) => {
    const j = i + d; if (j < 0 || j >= sections.length) return;
    const out = [...sections]; [out[i], out[j]] = [out[j], out[i]]; onChange(out);
  };
  const add = (type: string, at: number) => {
    const t = SECTION_TYPES[type];
    const data = emptyObject(t.fields);
    if (type === "cta_band") data.use_default = true;
    const s: Section = { id: uid(), type, enabled: true, data };
    onChange([...sections.slice(0, at), s, ...sections.slice(at)]);
    setAdding(null); setOpen(s.id);
  };

  return (
    <div className="sx">
      {!sections.length ? <div className="a-empty">This page has no sections yet.</div> : null}
      {sections.map((s, i) => {
        const t = SECTION_TYPES[s.type];
        const isOpen = open === s.id;
        return (
          <div key={s.id} className={"sx-item" + (isOpen ? " open" : "") + (s.enabled === false ? " off" : "")}>
            <div className="sx-head">
              <button type="button" className="sx-toggle" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen}>
                <span className="f-caret">▸</span>
                <span className="sx-type">{t?.label || s.type}</span>
                <span className="sx-sum">{summary(s)}</span>
                {s.anchor ? <code className="sx-anchor">#{s.anchor}</code> : null}
              </button>
              {ro ? (s.enabled === false ? <span className="a-badge">hidden</span> : null) : <span className="f-tools">
                <label className="sx-on" title={s.enabled === false ? "Hidden on the site" : "Shown on the site"}>
                  <input type="checkbox" checked={s.enabled !== false} onChange={e => update(i, { ...s, enabled: e.target.checked })} /> Show
                </label>
                <button type="button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" title="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" title="Duplicate" onClick={() => onChange([...sections.slice(0, i + 1), { ...structuredClone(s), id: uid(), anchor: "" }, ...sections.slice(i + 1)])}>⧉</button>
                <button type="button" title="Delete" className="danger" onClick={() => { if (confirm(`Delete the "${t?.label || s.type}" section?`)) onChange(sections.filter((_, k) => k !== i)); }}>×</button>
              </span>}
            </div>
            {isOpen ? (
              <div className="sx-body">
                {t ? <p className="f-help sx-desc">{t.description}</p> : null}
                {t ? (
                  <SchemaForm fields={t.fields} value={s.data} onChange={data => update(i, { ...s, data })} />
                ) : (
                  <RawJson value={s.data} onChange={data => update(i, { ...s, data })} />
                )}
                <details className="sx-adv">
                  <summary>Anchor and Lex tip</summary>
                  <SchemaForm fields={COMMON} value={{ anchor: s.anchor || "", tip: s.tip || { text: "", label: "", href: "" } }}
                    onChange={v => update(i, { ...s, anchor: String(v.anchor || "").toLowerCase().replace(/[^a-z0-9-]/g, ""), tip: v.tip?.text ? v.tip : null })} />
                </details>
              </div>
            ) : null}
            {ro ? null : <button type="button" className="sx-insert" title="Add a section here" onClick={() => setAdding(i + 1)}>+</button>}
          </div>
        );
      })}
      {ro ? null : <button type="button" className="a-btn" onClick={() => setAdding(sections.length)}>+ Add section</button>}
      {adding !== null ? (
        <Modal title="Add a section" onClose={() => setAdding(null)} wide>
          <div className="sx-types">
            {Object.entries(SECTION_TYPES).map(([key, t]) => (
              <button key={key} type="button" className="sx-type-card" onClick={() => add(key, adding)}>
                <b>{t.label}</b><span>{t.description}</span>
              </button>
            ))}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function RawJson({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [bad, setBad] = useState(false);
  return (
    <div className="f-row wide">
      <span className="f-label">Data (JSON). This section type isn&apos;t known to the editor.</span>
      <textarea className={"f-in f-code" + (bad ? " bad" : "")} rows={12} value={text} onChange={e => {
        setText(e.target.value);
        try { onChange(JSON.parse(e.target.value)); setBad(false); } catch { setBad(true); }
      }} />
    </div>
  );
}
