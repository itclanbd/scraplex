"use client";
import { useEffect, useState } from "react";
import { priceLabel, unitLabel } from "@/lib/site";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Card, Empty, ErrorBox, Header, Loading, Modal, SaveBar, Status, timeAgo, useToast } from "../ui";
import { NumInput, ReadOnly, SchemaForm } from "../fields";
import { useDraft } from "../useDraft";
import { ReadOnlyNote, StatusSelect, useDocAccess } from "../perms";
import { SeoPreview } from "./Pages";
import { guideFields, scraperFields } from "@/lib/cms/schemas";
import {
  errorMessage, type ScraperSummary,
  useCreateGuideMutation, useCreateScraperMutation, useDeleteGuideMutation, useDeleteScraperMutation,
  useGetGuideQuery, useGetScraperQuery, useListGuidesQuery, useListScrapersQuery,
  useReorderScrapersMutation, useSaveGuideMutation, useSaveScraperMutation,
} from "@/lib/store/api";
import { reorderItems, slugify } from "@/lib/util";
import type { Guide, Scraper } from "@/lib/types";

/* ---------- Scrapers ---------- */
export function ScrapersList() {
  const { data, isLoading, error, refetch } = useListScrapersQuery();
  const [reorder, { isLoading: reordering }] = useReorderScrapersMutation();
  const [items, setItems] = useState<ScraperSummary[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const { canCreate, canPublish } = useDocAccess("scrapers");
  const toast = useToast();

  useEffect(() => { if (data) setItems(data); }, [data]);

  const canReorder = canCreate && (canPublish || !items.some(s => s.status === "published"));
  const nextSort = items.length ? Math.max(...items.map(s => Number(s.sort) || 0)) + 1 : 1;

  async function commitOrder(next: ScraperSummary[]) {
    if (next.map(s => s.id).join() === items.map(s => s.id).join()) return;
    const prev = items;
    setItems(next.map((s, idx) => ({ ...s, sort: idx + 1 })));
    const r = await reorder(next.map(s => s.id));
    if ("error" in r) {
      setItems(prev);
      toast(errorMessage(r.error), "err");
    } else {
      toast("Scraper order saved.");
    }
  }

  function moveBy(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    void commitOrder(next);
  }

  return (
    <>
      <Header title="Scrapers" sub="Each scraper gets its own page at /scrapers/<slug>, a card on the home page and a spot in the demo and pricing calculator. Drag rows to reorder." actions={canCreate ? <button className="a-btn primary" onClick={() => setCreating(true)}>New scraper</button> : null} />
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !items.length ? <Empty>No scrapers yet.</Empty> : (
          <table className="a-table">
            <thead><tr>{canReorder ? <th className="a-drag-col" aria-label="Reorder"></th> : null}<th>Scraper</th><th>Price</th><th>Order</th><th>Status</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {items.map((s, idx) => {
                const cls = [
                  dragId === s.id ? "a-dragging" : "",
                  dropTarget?.id === s.id ? (dropTarget.after ? "a-drop-after" : "a-drop-before") : "",
                ].filter(Boolean).join(" ") || undefined;
                return (
                  <tr key={s.id} className={cls}
                    draggable={canReorder && !reordering}
                    onDragStart={e => {
                      if (!canReorder || reordering) return;
                      setDragId(s.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", s.id);
                    }}
                    onDragOver={e => {
                      if (!canReorder || !dragId || dragId === s.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      const rect = e.currentTarget.getBoundingClientRect();
                      const after = e.clientY - rect.top > rect.height / 2;
                      if (dropTarget?.id !== s.id || dropTarget.after !== after) setDropTarget({ id: s.id, after });
                    }}
                    onDragLeave={e => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dropTarget?.id === s.id) setDropTarget(null);
                    }}
                    onDrop={e => {
                      if (!canReorder || !dragId) return;
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const after = e.clientY - rect.top > rect.height / 2;
                      const next = reorderItems(items, dragId, s.id, after);
                      setDragId(null);
                      setDropTarget(null);
                      void commitOrder(next);
                    }}
                    onDragEnd={() => { setDragId(null); setDropTarget(null); }}>
                    {canReorder ? <td className="a-drag-col"><span className="a-drag" title="Drag to reorder" aria-hidden="true">⋮⋮</span></td> : null}
                    <td><span className="a-row-ic">{s.icon_url ? <img src={s.icon_url} alt="" /> : null}</span><NextLink href={`/admin/scrapers/${s.id}`} className="a-strong">{s.name}</NextLink><div className="a-muted"><code>/scrapers/{s.slug}</code> · {s.cat_name}</div></td>
                    <td>{priceLabel(s)} <span className="a-muted">{unitLabel(s)}</span>{s.run_on_platform ? <> <span className="a-badge s-new">Try now</span></> : null}</td>
                    <td>
                      <span className="a-inline">
                        <span>{s.sort}</span>
                        {canReorder ? (
                          <span className="f-tools">
                            <button type="button" title="Move up" aria-label={`Move ${s.name} up`} disabled={reordering || idx === 0} onClick={() => moveBy(idx, -1)}>↑</button>
                            <button type="button" title="Move down" aria-label={`Move ${s.name} down`} disabled={reordering || idx === items.length - 1} onClick={() => moveBy(idx, 1)}>↓</button>
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td><Status value={s.status} /></td>
                    <td className="a-muted">{timeAgo(s.updated_at)}</td>
                    <td className="a-right"><a className="a-btn sm ghost" href={`/scrapers/${s.slug}`} target="_blank" rel="noopener">View ↗</a> <NextLink className="a-btn sm" href={`/admin/scrapers/${s.id}`}>Edit</NextLink></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      {creating ? <NewItem kind="scraper" defaultSort={nextSort} onClose={() => setCreating(false)} /> : null}
    </>
  );
}

export function ScraperEdit({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useGetScraperQuery(id);
  const [save] = useSaveScraperMutation();
  const [del] = useDeleteScraperMutation();
  const router = useRouter(), toast = useToast();
  const { draft, setDraft, dirty, saving, save: doSave, reset } = useDraft<Scraper>(data, d => save({ ...d, price: Number(d.price), sort: Math.trunc(Number(d.sort)) || 0 }) as any);
  const acc = useDocAccess("scrapers", data?.status);
  if (isLoading || (!draft && !error)) return <Loading />;
  if (error || !draft) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  return (
    <>
      <Header back={{ href: "/admin/scrapers", label: "Scrapers" }} title={draft.name || "(unnamed)"}
        sub={<><code>/scrapers/{draft.slug}</code> · <Status value={draft.status} /> · updated {timeAgo(data?.updated_at)}</>}
        actions={<StatusControls acc={acc} status={draft.status} sort={draft.sort} href={`/scrapers/${draft.slug}`} onChange={p => setDraft({ ...draft, ...p })} />} />
      <ReadOnlyNote text={acc.reason} />
      <div className="a-split">
        <div className="a-split-main"><ReadOnly value={!acc.canEdit}><Card><SchemaForm fields={scraperFields} value={draft} onChange={v => setDraft(v as Scraper)} /></Card></ReadOnly></div>
        <div className="a-split-side">
          {draft.run_on_platform ? (
            <Card title="Record credit costing">
              <p style={{ marginTop: 0 }}><b>{draft.cost_per_record != null ? `${draft.cost_per_record} credit${Number(draft.cost_per_record) <= 1 ? "" : "s"}` : "Default rate"}</b> per {draft.unit || "record"}</p>
              <p className="a-muted">Loaded dynamically everywhere on the site and in customer runs.</p>
              <NextLink className="a-btn sm" href="/admin/billing">Change in Billing → Prices</NextLink>
            </Card>
          ) : null}
          <Card title="Search preview"><SeoPreview title={draft.seo_title || `${draft.name} | Scraplex`} desc={draft.seo_description || draft.short} path={`/scrapers/${draft.slug}`} /></Card>
          {acc.canDelete ? <Card title="Danger zone">
            <button className="a-btn danger" onClick={async () => {
              if (!confirm(`Delete ${draft.name}? Guides that point to it will lose their scraper box.`)) return;
              const r = await del(draft.id);
              if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("Scraper deleted."); router.push("/admin/scrapers"); }
            }}>Delete scraper</button>
          </Card> : null}
        </div>
      </div>
      {acc.canEdit ? <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={reset} /> : null}
    </>
  );
}

/* ---------- Guides ---------- */
export function GuidesList() {
  const { data, isLoading, error, refetch } = useListGuidesQuery();
  const [creating, setCreating] = useState(false);
  const { canCreate } = useDocAccess("guides");
  return (
    <>
      <Header title="Guides" sub="Step-by-step articles at /guides/<slug>. Newest date first on the site." actions={canCreate ? <button className="a-btn primary" onClick={() => setCreating(true)}>New guide</button> : null} />
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !data?.length ? <Empty>No guides yet.</Empty> : (
          <table className="a-table">
            <thead><tr><th>Guide</th><th>Date</th><th>Status</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {data.map(g => (
                <tr key={g.id}>
                  <td><NextLink href={`/admin/guides/${g.id}`} className="a-strong">{g.title}</NextLink><div className="a-muted"><code>/guides/{g.slug}</code> · {g.scraper_slug || "no scraper"}</div></td>
                  <td>{g.date}</td>
                  <td><Status value={g.status} /></td>
                  <td className="a-muted">{timeAgo(g.updated_at)}</td>
                  <td className="a-right"><a className="a-btn sm ghost" href={`/guides/${g.slug}`} target="_blank" rel="noopener">View ↗</a> <NextLink className="a-btn sm" href={`/admin/guides/${g.id}`}>Edit</NextLink></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {creating ? <NewItem kind="guide" onClose={() => setCreating(false)} /> : null}
    </>
  );
}

export function GuideEdit({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useGetGuideQuery(id);
  const [save] = useSaveGuideMutation();
  const [del] = useDeleteGuideMutation();
  const router = useRouter(), toast = useToast();
  const { draft, setDraft, dirty, saving, save: doSave, reset } = useDraft<Guide>(data, d => save(d) as any);
  const acc = useDocAccess("guides", data?.status);
  if (isLoading || (!draft && !error)) return <Loading />;
  if (error || !draft) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  return (
    <>
      <Header back={{ href: "/admin/guides", label: "Guides" }} title={draft.title || "(untitled)"}
        sub={<><code>/guides/{draft.slug}</code> · <Status value={draft.status} /> · updated {timeAgo(data?.updated_at)}</>}
        actions={<StatusControls acc={acc} status={draft.status} href={`/guides/${draft.slug}`} onChange={p => setDraft({ ...draft, ...p })} />} />
      <ReadOnlyNote text={acc.reason} />
      <div className="a-split">
        <div className="a-split-main"><ReadOnly value={!acc.canEdit}><Card><SchemaForm fields={guideFields} value={draft} onChange={v => setDraft(v as Guide)} /></Card></ReadOnly></div>
        <div className="a-split-side">
          <Card title="Search preview"><SeoPreview title={draft.seo_title || `${draft.title} | Scraplex`} desc={draft.seo_description || draft.description} path={`/guides/${draft.slug}`} /></Card>
          {acc.canDelete ? <Card title="Danger zone">
            <button className="a-btn danger" onClick={async () => {
              if (!confirm(`Delete "${draft.title}"?`)) return;
              const r = await del(draft.id);
              if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("Guide deleted."); router.push("/admin/guides"); }
            }}>Delete guide</button>
          </Card> : null}
        </div>
      </div>
      {acc.canEdit ? <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={reset} /> : null}
    </>
  );
}

/* ---------- Shared ---------- */
function StatusControls({ acc, status, sort, href, onChange }: { acc: ReturnType<typeof useDocAccess>; status: string; sort?: number; href: string; onChange: (p: any) => void }) {
  return (
    <>
      <a className="a-btn ghost" href={href} target="_blank" rel="noopener">View ↗</a>
      {sort !== undefined ? <label className="a-inline">Order <fieldset className="a-fieldset a-inline" disabled={!acc.canEdit}><NumInput className="f-in a-num" value={sort} onChange={v => onChange({ sort: v })} /></fieldset></label> : null}
      <StatusSelect value={status} onChange={v => onChange({ status: v })} canPublish={acc.canPublish} disabled={!acc.canEdit} />
    </>
  );
}

function NewItem({ kind, defaultSort = 1, onClose }: { kind: "scraper" | "guide"; defaultSort?: number; onClose: () => void }) {
  const [title, setTitle] = useState(""), [slug, setSlug] = useState(""), [touched, setTouched] = useState(false);
  const [sort, setSort] = useState(String(defaultSort));
  const [createScraper, s1] = useCreateScraperMutation();
  const [createGuide, s2] = useCreateGuideMutation();
  const router = useRouter(), toast = useToast();
  const sl = touched ? slug : slugify(title);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = kind === "scraper"
      ? await createScraper({ name: title, short_name: title, slug: sl, status: "draft", sort: Math.trunc(Number(sort)) || 0, unit: "results", cat: "ecom", demo: { input: [], log: [], cols: [], sel: 0, wrap: -1, rows: [], result: "" } })
      : await createGuide({ title, slug: sl, status: "draft", date: new Date().toISOString().slice(0, 10), read_time: "5 min", body: "<p>Start writing…</p>" });
    if ("error" in r) toast(errorMessage(r.error), "err");
    else { toast(`${kind === "scraper" ? "Scraper" : "Guide"} created as a draft.`); router.push(`/admin/${kind}s/${r.data!.id}`); }
  };
  return (
    <Modal title={kind === "scraper" ? "New scraper" : "New guide"} onClose={onClose}>
      <form className="f-grid" onSubmit={submit}>
        <label className="f-row wide"><span className="f-label">{kind === "scraper" ? "Name" : "Title"}</span><input className="f-in" autoFocus required value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className={kind === "scraper" ? "f-row" : "f-row wide"}><span className="f-label">URL slug</span><input className="f-in" required value={sl} onChange={e => { setTouched(true); setSlug(e.target.value); }} /><small className="f-help">/{kind}s/{sl || "…"}. Starts as a draft.</small></label>
        {kind === "scraper" ? <label className="f-row"><span className="f-label">Order</span><input className="f-in" type="number" step={1} value={sort} onChange={e => setSort(e.target.value)} /><small className="f-help">Lower numbers appear first on the site.</small></label> : null}
        <div className="a-actions wide"><button className="a-btn primary" disabled={s1.isLoading || s2.isLoading || !title}>Create</button></div>
      </form>
    </Modal>
  );
}
