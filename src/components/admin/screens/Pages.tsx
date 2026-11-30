"use client";
import { useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Card, Empty, ErrorBox, Header, Loading, Modal, SaveBar, Status, timeAgo, useToast } from "../ui";
import { ReadOnly, SchemaForm } from "../fields";
import { SectionsEditor } from "../SectionsEditor";
import { useDraft } from "../useDraft";
import { ReadOnlyNote, StatusSelect, useDocAccess } from "../perms";
import { pageMetaFields } from "@/lib/cms/schemas";
import { errorMessage, useCreatePageMutation, useDeletePageMutation, useGetPageQuery, useListPagesQuery, useSavePageMutation } from "@/lib/store/api";
import { slugify } from "@/lib/util";
import type { Page } from "@/lib/types";

export function PagesList() {
  const { data, isLoading, error, refetch } = useListPagesQuery();
  const [creating, setCreating] = useState(false);
  const { canCreate } = useDocAccess("pages");
  return (
    <>
      <Header title="Pages" sub="Every page on the site is a list of sections you can edit, reorder and hide." actions={canCreate ? <button className="a-btn primary" onClick={() => setCreating(true)}>New page</button> : null} />
      <Card>
        {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !data?.length ? <Empty>No pages yet.</Empty> : (
          <table className="a-table">
            <thead><tr><th>Page</th><th>URL</th><th>Status</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {data.map(p => (
                <tr key={p.id}>
                  <td><NextLink href={`/admin/pages/${p.id}`} className="a-strong">{p.title || "(untitled)"}</NextLink>{p.noindex ? <span className="a-badge">hidden from search</span> : null}</td>
                  <td><code>{p.path}</code></td>
                  <td><Status value={p.status} /></td>
                  <td className="a-muted">{timeAgo(p.updated_at)}</td>
                  <td className="a-right"><a className="a-btn sm ghost" href={p.path} target="_blank" rel="noopener">View ↗</a> <NextLink className="a-btn sm" href={`/admin/pages/${p.id}`}>Edit</NextLink></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {creating ? <NewPage onClose={() => setCreating(false)} /> : null}
    </>
  );
}

function NewPage({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState(""), [path, setPath] = useState(""), [touched, setTouched] = useState(false);
  const [create, { isLoading }] = useCreatePageMutation();
  const router = useRouter(), toast = useToast();
  const p = touched ? path : "/" + slugify(title);
  return (
    <Modal title="New page" onClose={onClose}>
      <form className="f-grid" onSubmit={async e => {
        e.preventDefault();
        const r = await create({
          title, path: p, status: "draft", seo_title: "", seo_description: "", sort: 50,
          sections: [
            { id: "hero", type: "page_hero", enabled: true, data: { say: "", title, ledes: [""], buttons: [], stats: [], ledger: [] } },
            { id: "body", type: "rich_text", enabled: true, data: { eyebrow: "", title: "", lede: "", html: "<p>Start writing…</p>" } },
            { id: "band", type: "cta_band", enabled: true, data: { use_default: true, title: "", text: "", buttons: [] } },
          ],
        });
        if ("error" in r) toast(errorMessage(r.error), "err");
        else { toast("Page created as a draft."); router.push(`/admin/pages/${r.data.id}`); }
      }}>
        <label className="f-row wide"><span className="f-label">Page name</span><input className="f-in" autoFocus required value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="f-row wide"><span className="f-label">URL path</span><input className="f-in" required value={p} onChange={e => { setTouched(true); setPath(e.target.value); }} /><small className="f-help">Starts as a draft, so nobody sees it until you publish.</small></label>
        <div className="a-actions wide"><button className="a-btn primary" disabled={isLoading || !title}>Create page</button></div>
      </form>
    </Modal>
  );
}

export function PageEdit({ id }: { id: string }) {
  const { data, isLoading, error, refetch } = useGetPageQuery(id);
  const [save] = useSavePageMutation();
  const [del] = useDeletePageMutation();
  const router = useRouter(), toast = useToast();
  const { draft, setDraft, dirty, saving, save: doSave, reset } = useDraft<Page>(data, d => save(d) as any);
  const acc = useDocAccess("pages", data?.status);

  if (isLoading || (!draft && !error)) return <Loading />;
  if (error || !draft) return <ErrorBox text={errorMessage(error)} retry={refetch} />;
  const set = (patch: Partial<Page>) => setDraft({ ...draft, ...patch });
  const locked = draft.path === "/" || draft.path === "/404";

  return (
    <>
      <Header
        back={{ href: "/admin/pages", label: "Pages" }}
        title={draft.title || "(untitled)"}
        sub={<><code>{draft.path}</code> · <Status value={draft.status} /> · updated {timeAgo(data?.updated_at)}</>}
        actions={<>
          <a className="a-btn ghost" href={draft.path} target="_blank" rel="noopener">View ↗</a>
          <StatusSelect value={draft.status} onChange={status => set({ status })} canPublish={acc.canPublish} disabled={!acc.canEdit} />
        </>}
      />
      <ReadOnlyNote text={acc.reason} />
      <div className="a-split">
        <div className="a-split-main"><ReadOnly value={!acc.canEdit}>
          <Card title="Sections"><SectionsEditor sections={draft.sections || []} onChange={sections => set({ sections })} /></Card>
        </ReadOnly></div>
        <div className="a-split-side">
          <ReadOnly value={!acc.canEdit}><Card title="Page settings">
            <SchemaForm fields={locked ? pageMetaFields.filter(f => f.name !== "path") : pageMetaFields} value={{ ...draft, tip: draft.tip || { text: "", label: "", href: "" } }}
              onChange={v => set({ title: v.title, path: v.path ?? draft.path, seo_title: v.seo_title, seo_description: v.seo_description, og_image: v.og_image, noindex: v.noindex, tip: v.tip?.text ? v.tip : null })} />
            <SeoPreview title={draft.seo_title || draft.title} desc={draft.seo_description} path={draft.path} />
          </Card></ReadOnly>
          {!locked && acc.canDelete ? (
            <Card title="Danger zone">
              <button className="a-btn danger" onClick={async () => {
                if (!confirm(`Delete the page ${draft.path}? This can't be undone.`)) return;
                const r = await del(draft.id);
                if ("error" in r) toast(errorMessage(r.error), "err"); else { toast("Page deleted."); router.push("/admin/pages"); }
              }}>Delete page</button>
            </Card>
          ) : null}
        </div>
      </div>
      {acc.canEdit ? <SaveBar dirty={dirty} saving={saving} onSave={doSave} onReset={reset} /> : null}
    </>
  );
}

export function SeoPreview({ title, desc, path }: { title: string; desc: string; path: string }) {
  const host = typeof window !== "undefined" ? location.host : "";
  return (
    <div className="seo-prev" aria-label="Search result preview">
      <small>{host}{path === "/" ? "" : path}</small>
      <b className={title.length > 60 ? "long" : ""}>{title || "Page title"}</b>
      <p className={desc.length > 160 ? "long" : ""}>{desc || "Add an SEO description: one or two sentences people see in search results."}</p>
      <small className="a-muted">Title {title.length}/60 · Description {desc.length}/160</small>
    </div>
  );
}
