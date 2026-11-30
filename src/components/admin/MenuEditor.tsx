"use client";
import { uid } from "@/lib/util";
import type { MenuItem } from "@/lib/types";

/* Tree editor for a menu: up to three levels. Top-level items with children become
   dropdowns in the header, or columns in the footer. */
export function MenuEditor({ items, onChange, depth = 0, maxDepth = 2 }: { items: MenuItem[]; onChange: (v: MenuItem[]) => void; depth?: number; maxDepth?: number }) {
  const set = (i: number, it: MenuItem) => onChange(items.map((x, k) => (k === i ? it : x)));
  const move = (i: number, d: number) => {
    const j = i + d; if (j < 0 || j >= items.length) return;
    const out = [...items]; [out[i], out[j]] = [out[j], out[i]]; onChange(out);
  };
  const indent = (i: number) => {
    if (i === 0 || depth >= maxDepth) return;
    const prev = items[i - 1], it = items[i];
    onChange(items.flatMap((x, k) => (k === i ? [] : k === i - 1 ? [{ ...prev, children: [...(prev.children || []), it] }] : [x])));
  };
  return (
    <ul className={"mn" + (depth ? " mn-sub" : "")}>
      {items.map((it, i) => (
        <li key={it.id} className="mn-item">
          <div className="mn-row">
            <input className="f-in" aria-label="Label" placeholder="Label" value={it.label} onChange={e => set(i, { ...it, label: e.target.value })} />
            <input className="f-in" aria-label="Link" placeholder={depth === 0 ? "Link (optional for a column)" : "/page, #section or https://…"} value={it.href} onChange={e => set(i, { ...it, href: e.target.value })} />
            <label className="f-check" title="Open in a new tab"><input type="checkbox" checked={!!it.newTab} onChange={e => set(i, { ...it, newTab: e.target.checked })} /> New tab</label>
            {depth === 0 ? (
              <select className="f-in mn-src" aria-label="Fill from" value={it.source || ""} onChange={e => set(i, { ...it, source: e.target.value as MenuItem["source"] })} title="Fill this item's links automatically">
                <option value="">Manual links</option><option value="scrapers">All scrapers</option><option value="guides">Latest guides</option>
              </select>
            ) : null}
            <span className="f-tools">
              <button type="button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" title="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" title="Make it a child of the item above" disabled={i === 0 || depth >= maxDepth} onClick={() => indent(i)}>→</button>
              <button type="button" title="Remove" className="danger" onClick={() => { if (!it.children?.length || confirm(`Remove "${it.label}" and its ${it.children.length} child links?`)) onChange(items.filter((_, k) => k !== i)); }}>×</button>
            </span>
          </div>
          {it.source ? <p className="f-help mn-note">Links are filled automatically from {it.source === "scrapers" ? "published scrapers" : "the newest guides"}.</p> : null}
          {(it.children?.length || 0) > 0 && !it.source ? (
            <MenuEditor items={it.children!} depth={depth + 1} maxDepth={maxDepth} onChange={c => set(i, { ...it, children: c })} />
          ) : null}
          {depth < maxDepth && !it.source ? (
            <button type="button" className="a-btn sm ghost mn-addchild" onClick={() => set(i, { ...it, children: [...(it.children || []), { id: uid(), label: "", href: "" }] })}>+ Child link</button>
          ) : null}
        </li>
      ))}
      {depth === 0 ? <li><button type="button" className="a-btn sm" onClick={() => onChange([...items, { id: uid(), label: "", href: "" }])}>+ Add item</button></li> : null}
    </ul>
  );
}
