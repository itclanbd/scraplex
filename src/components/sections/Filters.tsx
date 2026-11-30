"use client";
import { useEffect, useRef, useState } from "react";
import { say } from "@/lib/lex";

/* Client-side filters for the scraper and guide lists. The lists themselves are server-rendered;
   these only toggle `hidden` on the items, so every card is in the HTML for search engines. */

export function ScraperFilter({ placeholder, categories, requestTitle, emptyTitle }: {
  placeholder: string; categories: { key: string; label: string }[]; requestTitle: string; emptyTitle: string;
}) {
  const [q, setQ] = useState(""), [cat, setCat] = useState("all");
  useEffect(() => {
    const t = q.toLowerCase().trim(); let n = 0;
    document.querySelectorAll<HTMLElement>("[data-s-list] .card").forEach(c => {
      const show = (cat === "all" || c.dataset.cat === cat) && (!t || (c.dataset.text || "").includes(t));
      c.hidden = !show; if (show) n++;
    });
    const title = document.querySelector("[data-s-req-title]");
    if (title) title.textContent = n ? requestTitle : emptyTitle;
  }, [q, cat, requestTitle, emptyTitle]);
  return (
    <div className="s-tools">
      <label htmlFor="s-q" className="sr-only">Search scrapers</label>
      <input id="s-q" className="s-search" type="search" placeholder={placeholder} autoComplete="off" value={q} onChange={e => setQ(e.target.value)} />
      <div className="seg" role="group" aria-label="Filter by category">
        {categories.map(c => <button key={c.key} type="button" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>{c.label}</button>)}
      </div>
    </div>
  );
}

export function GuideFilter({ groups }: { groups: { key: string; label: string }[] }) {
  const [g, setG] = useState("all");
  const first = useRef(true);
  useEffect(() => {
    let n = 0;
    document.querySelectorAll<HTMLElement>("[data-g]").forEach(el => {
      const show = g === "all" || el.dataset.g === g; el.hidden = !show; if (show) n++;
    });
    const empty = document.querySelector<HTMLElement>("[data-g-empty]");
    if (empty) empty.hidden = n > 0;
    if (first.current) { first.current = false; return; }
    const label = groups.find(x => x.key === g)?.label || "";
    say(document.querySelector<HTMLElement>("[data-r=hero-say]"), g === "all" ? "All guides, newest first." : `Showing ${n} ${label} guide${n === 1 ? "" : "s"}.`, 18);
  }, [g, groups]);
  return (
    <div className="g-filters seg" role="group" aria-label="Filter guides by site">
      {groups.map(x => <button key={x.key} type="button" aria-pressed={g === x.key} onClick={() => setG(x.key)}>{x.label}</button>)}
    </div>
  );
}

/* Highlights the table-of-contents entry for the heading in view. */
export function TocSpy() {
  useEffect(() => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-toc] a")];
    const heads = links.map(a => document.getElementById(a.getAttribute("href")!.slice(1))).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
    }), { rootMargin: "-20% 0px -70% 0px" });
    heads.forEach(h => io.observe(h));
    return () => io.disconnect();
  }, []);
  return null;
}

export function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  return (
    <button type="button" className="copy-btn" onClick={() => {
      const done = (ok: boolean) => { setLabel(ok ? "Copied" : "Select and copy"); setTimeout(() => setLabel("Copy"), 1600); };
      try { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); } catch { done(false); }
    }}>{label}</button>
  );
}
