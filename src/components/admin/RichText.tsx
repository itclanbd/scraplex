"use client";
/* Visual (WYSIWYG) editor for "html" fields. It edits the HTML directly in a contentEditable area,
   so markup it has no button for (ids, .tbl wrappers, .code blocks, target attributes) is kept as is.
   An HTML tab stays available for editing the source. */
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaPicker } from "./MediaLibrary";
import { useCan } from "./perms";

type Active = { block: string; bold: boolean; italic: boolean; link: boolean; code: boolean; ul: boolean; ol: boolean; table: boolean };
const NONE: Active = { block: "", bold: false, italic: false, link: false, code: false, ul: false, ol: false, table: false };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* Tags kept when pasting from other pages or documents; anything else is unwrapped to its text. */
const PASTE_KEEP = new Set(["P", "H2", "H3", "STRONG", "B", "EM", "I", "U", "A", "UL", "OL", "LI", "BR", "CODE", "PRE", "BLOCKQUOTE", "IMG", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD"]);
const PASTE_ATTRS: Record<string, string[]> = { A: ["href"], IMG: ["src", "alt"], TD: ["colspan", "rowspan"], TH: ["colspan", "rowspan"] };
const PASTE_DROP = new Set(["SCRIPT", "STYLE", "META", "LINK", "TITLE", "HEAD", "IFRAME", "OBJECT", "SVG", "NOSCRIPT", "TEMPLATE"]);

function cleanPaste(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      walk(child);
      const tag = child.tagName;
      if (PASTE_DROP.has(tag)) { child.remove(); continue; }
      const mapped = tag === "H1" ? "H2" : /^H[4-6]$/.test(tag) ? "H3" : tag === "DIV" ? "P" : tag;
      if (!PASTE_KEEP.has(mapped)) { child.replaceWith(...Array.from(child.childNodes)); continue; }
      let el = child;
      if (mapped !== tag) { el = doc.createElement(mapped); el.append(...Array.from(child.childNodes)); child.replaceWith(el); }
      const keep = PASTE_ATTRS[mapped] || [];
      for (const a of Array.from(el.attributes)) if (!keep.includes(a.name)) el.removeAttribute(a.name);
      if (mapped === "A" && /^\s*javascript:/i.test(el.getAttribute("href") || "")) el.removeAttribute("href");
    }
  };
  walk(doc.body);
  return doc.body.innerHTML.replace(/<!--[\s\S]*?-->/g, "").replace(/<p>\s*<\/p>/g, "");
}

/* Toolbar button that keeps the editor's selection (mousedown would otherwise blur it). */
function B({ on, title, onClick, children, disabled }: { on?: boolean; title: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" title={title} aria-pressed={on} disabled={disabled} onMouseDown={e => e.preventDefault()} onClick={onClick}>{children}</button>;
}

export function RichTextInput({ id, rows, inline, readOnly: ro = false, value, onChange }: { id?: string; rows: number; inline?: boolean; readOnly?: boolean; value: string; onChange: (v: string) => void }) {
  const canMedia = useCan()("media.view");
  const [mode, setMode] = useState<"visual" | "html">("visual");
  const [picking, setPicking] = useState(false);
  const [active, setActive] = useState<Active>(NONE);
  const [empty, setEmpty] = useState(!value);
  const ed = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const saved = useRef<Range | null>(null);

  /* Load the value into the editor whenever it changes from outside (first load, HTML tab, discard). */
  useEffect(() => {
    const el = ed.current;
    if (!el || value === last.current) return;
    el.innerHTML = value;
    last.current = value;
    setEmpty(!value.trim());
  }, [value]);

  const emit = useCallback(() => {
    const el = ed.current; if (!el) return;
    const blank = !el.textContent?.trim() && !el.querySelector("img,table,hr");
    const html = blank ? "" : el.innerHTML;
    setEmpty(blank);
    if (html === last.current) return;
    last.current = html;
    onChange(html);
  }, [onChange]);

  const within = (sel: string): HTMLElement | null => {
    const el = ed.current, s = window.getSelection();
    if (!el || !s || !s.anchorNode || !el.contains(s.anchorNode)) return null;
    const start = s.anchorNode.nodeType === 1 ? (s.anchorNode as HTMLElement) : s.anchorNode.parentElement;
    const hit = start?.closest(sel) as HTMLElement | null;
    return hit && hit !== el && el.contains(hit) ? hit : null;
  };

  const refresh = useCallback(() => {
    const el = ed.current, s = window.getSelection();
    if (!el || !s || !s.anchorNode || !el.contains(s.anchorNode)) return;
    const block = within("h2,h3,h4,p,pre,li,blockquote,td,th")?.tagName.toLowerCase() || "";
    const code = within("code");
    setActive({
      block,
      bold: !/^(h\d|th)$/.test(block) && document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      link: !!within("a"),
      code: !!code && !code.closest("pre"),
      ul: !!within("ul"),
      ol: !!within("ol"),
      table: !!within("table"),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", refresh);
    return () => document.removeEventListener("selectionchange", refresh);
  }, [refresh]);

  const exec = (cmd: string, arg?: string) => {
    ed.current?.focus();
    document.execCommand(cmd, false, arg);
    emit(); refresh();
  };

  const block = (tag: string) => exec("formatBlock", active.block === tag ? "<p>" : `<${tag}>`);

  const caretInto = (node: Node) => {
    const r = document.createRange(); r.selectNodeContents(node); r.collapse(true);
    const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(r);
  };

  const link = () => {
    const a = within("a") as HTMLAnchorElement | null;
    const url = prompt(a ? "Link address (leave empty to remove the link)" : "Link address", a?.getAttribute("href") || "https://");
    if (url === null) return;
    if (a) {
      if (!url.trim()) { a.replaceWith(...Array.from(a.childNodes)); emit(); return; }
      a.setAttribute("href", url.trim()); emit(); return;
    }
    if (!url.trim()) return;
    const s = window.getSelection();
    if (s && !s.isCollapsed) exec("createLink", url.trim());
    else exec("insertHTML", `<a href="${esc(url.trim())}">${esc(url.trim())}</a>`);
  };

  const code = () => {
    const c = within("code");
    if (c && !c.closest("pre")) { c.replaceWith(...Array.from(c.childNodes)); emit(); refresh(); return; }
    const text = window.getSelection()?.toString() || "code";
    exec("insertHTML", `<code>${esc(text)}</code>`);
  };

  const codeBlock = () => {
    const text = window.getSelection()?.toString() || "";
    exec("insertHTML", `<div class="code"><pre><code>${esc(text) || "<br>"}</code></pre></div><p><br></p>`);
  };

  const anchor = () => {
    const h = within("h2,h3");
    if (!h) return;
    const suggested = h.id || (h.textContent || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const next = prompt("Heading id (for table-of-contents links, e.g. steps). Leave empty to remove.", suggested);
    if (next === null) return;
    const v = next.trim().replace(/^#/, "").replace(/\s+/g, "-");
    if (v) h.id = v; else h.removeAttribute("id");
    emit();
  };

  const insertTable = () => {
    exec("insertHTML",
      '<div class="tbl"><table><thead><tr><th>Column</th><th>Column</th></tr></thead>' +
      "<tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table></div><p><br></p>");
  };

  const tableOp = (op: "row" | "col" | "delrow" | "delcol" | "del") => {
    const cell = within("td,th") as HTMLTableCellElement | null;
    const table = within("table") as HTMLTableElement | null;
    if (!cell || !table) return;
    const row = cell.parentElement as HTMLTableRowElement;
    const idx = cell.cellIndex;
    const wrapper = (table.parentElement?.classList.contains("tbl") ? table.parentElement : table) as HTMLElement;
    const removeTable = () => { const p = document.createElement("p"); p.innerHTML = "<br>"; wrapper.replaceWith(p); caretInto(p); };
    if (op === "row") {
      const tr = document.createElement("tr");
      for (let i = 0; i < row.cells.length; i++) { const td = document.createElement("td"); td.innerHTML = "<br>"; tr.append(td); }
      if (row.parentElement?.tagName === "THEAD") { const body = table.tBodies[0] || table.createTBody(); body.prepend(tr); } else row.after(tr);
      caretInto(tr.cells[Math.min(idx, tr.cells.length - 1)]);
    } else if (op === "col") {
      for (const r of Array.from(table.rows)) {
        const ref = r.cells[idx];
        const c = document.createElement(r.parentElement?.tagName === "THEAD" ? "th" : "td");
        c.innerHTML = r.parentElement?.tagName === "THEAD" ? "Column" : "<br>";
        if (ref) ref.after(c); else r.append(c);
      }
    } else if (op === "delrow") {
      if (table.rows.length <= 1) removeTable();
      else { const next = (row.nextElementSibling || row.previousElementSibling) as HTMLTableRowElement | null; row.remove(); if (next?.cells[0]) caretInto(next.cells[0]); }
    } else if (op === "delcol") {
      if (row.cells.length <= 1) removeTable();
      else for (const r of Array.from(table.rows)) r.cells[idx]?.remove();
    } else if (confirm("Delete this table?")) removeTable();
    emit(); refresh();
  };

  const openPicker = () => {
    const s = window.getSelection();
    saved.current = s && s.rangeCount && ed.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    setPicking(true);
  };
  const insertImage = (url: string) => {
    setPicking(false);
    const el = ed.current; if (!el) return;
    el.focus();
    const s = window.getSelection();
    if (saved.current) { s?.removeAllRanges(); s?.addRange(saved.current); }
    else { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); s?.removeAllRanges(); s?.addRange(r); }
    exec("insertHTML", `<img src="${esc(url)}" alt="" loading="lazy">`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); link(); return; }
    if (e.key === "Enter" && (inline || (!e.shiftKey && within("pre")))) {
      e.preventDefault();
      if (!document.execCommand("insertLineBreak")) document.execCommand("insertHTML", false, "<br>");
      emit();
    }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const html = e.clipboardData.getData("text/html");
    const text = e.clipboardData.getData("text/plain");
    e.preventDefault();
    if (html && !inline && !within("pre")) document.execCommand("insertHTML", false, cleanPaste(html));
    else document.execCommand("insertText", false, text);
    emit();
  };

  const onFocus = () => {
    document.execCommand("defaultParagraphSeparator", false, "p");
    const el = ed.current;
    if (el && !inline && !el.innerHTML.trim()) { el.innerHTML = "<p><br></p>"; caretInto(el.firstChild!); }
  };

  const visual = mode === "visual";
  return (
    <div className={"f-html" + (ro ? " ro" : "")}>
      <div className="f-toolbar">
        <button type="button" onClick={() => setMode("visual")} aria-pressed={visual}>Visual</button>
        <button type="button" onClick={() => setMode("html")} aria-pressed={!visual}>HTML</button>
        {visual && !ro ? (
          <>
            <span className="f-sep" />
            {inline ? null : (
              <>
                <B title="Paragraph" on={active.block === "p"} onClick={() => block("p")}>¶</B>
                <B title="Heading" on={active.block === "h2"} onClick={() => block("h2")}>H2</B>
                <B title="Subheading" on={active.block === "h3"} onClick={() => block("h3")}>H3</B>
                <span className="f-sep" />
              </>
            )}
            <B title="Bold (Ctrl+B)" on={active.bold} onClick={() => exec("bold")}><b>B</b></B>
            <B title="Italic (Ctrl+I)" on={active.italic} onClick={() => exec("italic")}><i>I</i></B>
            <B title="Inline code" on={active.code} onClick={code}>{"</>"}</B>
            <B title="Link (Ctrl+K)" on={active.link} onClick={link}>Link</B>
            {inline ? null : (
              <>
                <span className="f-sep" />
                <B title="Bullet list" on={active.ul} onClick={() => exec("insertUnorderedList")}>• List</B>
                <B title="Numbered list" on={active.ol} onClick={() => exec("insertOrderedList")}>1. List</B>
                <B title="Table" onClick={insertTable}>Table</B>
                <B title="Code block" onClick={codeBlock}>{"{ }"}</B>
                {canMedia ? <B title="Insert image" onClick={openPicker}>Image</B> : null}
                <B title="Heading id, used by table-of-contents links" disabled={active.block !== "h2" && active.block !== "h3"} onClick={anchor}>#id</B>
              </>
            )}
            <B title="Clear formatting" onClick={() => exec("removeFormat")}>Clear</B>
          </>
        ) : null}
      </div>
      {visual && active.table && !ro ? (
        <div className="f-toolbar f-subbar">
          <span className="f-subbar-label">Table</span>
          <B title="Add row below" onClick={() => tableOp("row")}>+ Row</B>
          <B title="Add column to the right" onClick={() => tableOp("col")}>+ Column</B>
          <B title="Delete this row" onClick={() => tableOp("delrow")}>− Row</B>
          <B title="Delete this column" onClick={() => tableOp("delcol")}>− Column</B>
          <B title="Delete table" onClick={() => tableOp("del")}>Delete table</B>
        </div>
      ) : null}
      <div
        id={visual ? id : undefined}
        ref={ed}
        role="textbox"
        aria-multiline={!inline}
        className={"f-rich" + (inline ? " inline" : "") + (empty ? " is-empty" : "")}
        data-placeholder={inline ? "Type here…" : "Start writing…"}
        contentEditable={!ro}
        suppressContentEditableWarning
        hidden={!visual}
        style={inline ? undefined : { minHeight: `${Math.max(rows, 4) * 1.6}em` }}
        onInput={emit}
        onBlur={emit}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onFocus={onFocus}
      />
      {visual ? null : (
        <textarea id={id} className="f-in f-code" rows={rows} spellCheck={false} readOnly={ro} value={value} onChange={e => onChange(e.target.value)} />
      )}
      {picking ? <MediaPicker onClose={() => setPicking(false)} onPick={m => insertImage(m.url)} /> : null}
    </div>
  );
}
