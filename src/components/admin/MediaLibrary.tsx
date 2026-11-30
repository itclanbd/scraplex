"use client";
import { useRef, useState } from "react";
import { Modal, Loading, ErrorBox, Empty, useToast } from "./ui";
import { useCan } from "./perms";
import { errorMessage, useDeleteMediaMutation, useListMediaQuery, useUploadMediaMutation } from "@/lib/store/api";
import type { MediaFile } from "@/lib/types";

const MAX = 10 * 1024 * 1024;
const kb = (n: number) => (n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const isImage = (m: MediaFile) => m.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(m.name);

/* Media library: Supabase Storage bucket "media". Used as its own screen and as a picker in forms. */
export function MediaLibrary({ onPick }: { onPick?: (m: MediaFile) => void }) {
  const { data, isLoading, error, refetch } = useListMediaQuery();
  const [upload] = useUploadMediaMutation();
  const [remove] = useDeleteMediaMutation();
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const c = useCan(), canUpload = c("media.upload"), canDelete = c("media.delete");

  async function send(files: FileList | File[]) {
    const list = [...files];
    for (const f of list) {
      if (f.size > MAX) { toast(`${f.name} is larger than 10 MB.`, "err"); continue; }
      setBusy(n => n + 1);
      const res = await upload(f);
      setBusy(n => n - 1);
      if ("error" in res) toast(`${f.name}: ${errorMessage(res.error)}`, "err");
      else if (list.length === 1 && onPick) onPick(res.data);
    }
    if (list.length && !onPick) toast(list.length === 1 ? "Uploaded." : `Uploaded ${list.length} files.`);
  }

  const files = (data || []).filter(m => !q || m.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="m-lib">
      {canUpload ? (
      <div
        className={"m-drop" + (drag ? " on" : "")}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) send(e.dataTransfer.files); }}
      >
        <input ref={input} type="file" multiple hidden accept="image/*,application/pdf,video/mp4,.svg" onChange={e => { if (e.target.files) send(e.target.files); e.target.value = ""; }} />
        <button type="button" className="a-btn primary" onClick={() => input.current?.click()}>Upload files</button>
        <span>or drop them here. Images, PDFs or MP4, up to 10 MB each.</span>
        {busy ? <span className="m-busy"><span className="a-spin" /> Uploading {busy}…</span> : null}
      </div>
      ) : null}
      <input className="f-in m-search" placeholder="Search files" value={q} onChange={e => setQ(e.target.value)} />
      {isLoading ? <Loading /> : error ? <ErrorBox text={errorMessage(error)} retry={refetch} /> : !files.length ? (
        <Empty>{q ? "No files match." : "No files yet. Upload one to get started."}</Empty>
      ) : (
        <div className="m-grid">
          {files.map(m => (
            <figure key={m.path} className={"m-item" + (onPick ? " pick" : "")} onClick={onPick ? () => onPick(m) : undefined}>
              <div className="m-thumb">{isImage(m) ? <img src={m.url} alt="" loading="lazy" /> : <span>{m.name.split(".").pop()?.toUpperCase()}</span>}</div>
              <figcaption>
                <span className="m-name" title={m.name}>{m.name.replace(/^[a-z0-9]+-/, "")}</span>
                <small>{kb(m.size)}</small>
              </figcaption>
              {!onPick ? (
                <div className="m-ctl">
                  <button type="button" className="a-btn sm" onClick={async () => { try { await navigator.clipboard.writeText(m.url); toast("Link copied."); } catch { prompt("Copy this link", m.url); } }}>Copy link</button>
                  {canDelete ? <button type="button" className="a-btn sm danger" onClick={async () => {
                    if (!confirm(`Delete ${m.name}? Pages that use it will show a broken image.`)) return;
                    const r = await remove(m.path);
                    toast("error" in r ? errorMessage(r.error) : "Deleted.", "error" in r ? "err" : "ok");
                  }}>Delete</button> : null}
                </div>
              ) : null}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

export function MediaPicker({ onPick, onClose }: { onPick: (m: MediaFile) => void; onClose: () => void }) {
  return <Modal title="Choose a file" onClose={onClose} wide><MediaLibrary onPick={onPick} /></Modal>;
}
