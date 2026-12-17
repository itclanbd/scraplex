"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import NextLink from "next/link";

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: "ok" | "err"; text: string };
const ToastCtx = createContext<(text: string, kind?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = ++n.current;
    setList(l => [...l, { id, kind, text }]);
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), kind === "err" ? 7000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="a-toasts" aria-live="polite">
        {list.map(t => <div key={t.id} className={`a-toast ${t.kind}`} onClick={() => setList(l => l.filter(x => x.id !== t.id))}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Unsaved-changes guard ---------- */
let dirtyFlag = false;
export const isDirty = () => dirtyFlag;
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    dirtyFlag = dirty;
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", h);
    return () => { removeEventListener("beforeunload", h); dirtyFlag = false; };
  }, [dirty]);
}
/** Ctrl/Cmd+S saves. */
export function useSaveKey(save: () => void, enabled = true) {
  const ref = useRef(save); ref.current = save;
  useEffect(() => {
    if (!enabled) return;
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); ref.current(); } };
    addEventListener("keydown", h);
    return () => removeEventListener("keydown", h);
  }, [enabled]);
}

/* ---------- Bits ---------- */
export function Header({ title, sub, back, actions }: { title: React.ReactNode; sub?: React.ReactNode; back?: { href: string; label: string }; actions?: React.ReactNode }) {
  return (
    <div className="a-head">
      <div>
        {back ? <NextLink className="a-back" href={back.href}>← {back.label}</NextLink> : null}
        <h1>{title}</h1>
        {sub ? <p className="a-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="a-actions">{actions}</div> : null}
    </div>
  );
}

export function Status({ value }: { value: string }) {
  return <span className={`a-badge s-${value}`}>{value}</span>;
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return <div className="a-loading"><span className="a-spin" />{text}</div>;
}

export function ErrorBox({ text, retry }: { text: string; retry?: () => void }) {
  return <div className="a-error"><b>Something went wrong.</b> {text} {retry ? <button className="a-btn sm" onClick={retry}>Try again</button> : null}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="a-empty">{children}</div>;
}

export function Card({ title, children, actions, className = "" }: { title?: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={"a-card " + className}>
      {title || actions ? <div className="a-card-head">{title ? <h2>{title}</h2> : <span />}{actions}</div> : null}
      {children}
    </section>
  );
}

export function SaveBar({ dirty, saving, onSave, onReset, extra }: { dirty: boolean; saving: boolean; onSave: () => void; onReset?: () => void; extra?: React.ReactNode }) {
  return (
    <div className={"a-savebar" + (dirty ? " dirty" : "")}>
      <span>{saving ? "Saving…" : dirty ? "You have unsaved changes." : "All changes saved."}</span>
      <div className="a-actions">
        {extra}
        {onReset && dirty ? <button className="a-btn ghost" type="button" onClick={onReset} disabled={saving}>Discard</button> : null}
        <button className="a-btn primary" type="button" onClick={onSave} disabled={!dirty || saving}>{saving ? "Saving…" : "Save"} <kbd>Ctrl S</kbd></button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", h);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", h); document.body.style.overflow = ""; };
  }, [onClose]);
  // Rendered on <body>, so a modal opened from a table cell doesn't inherit the table's layout.
  return createPortal(
    <div className="a-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={"a-modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <div className="a-modal-head"><h2>{title}</h2><button className="a-icon-btn" type="button" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="a-modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function timeAgo(iso?: string | null) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const initials = (name: string, email = "") => ((name || email).trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "?");
