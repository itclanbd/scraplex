"use client";
import { useState } from "react";
import { productOf, type Product } from "@/lib/scraplex-api/products";
import { rowsOf, type Row } from "@/lib/scraplex-api/records";

const cell = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

function csv(rows: Row[], cols: string[]) {
  // Scraped text can start like a spreadsheet formula; the apostrophe stops it running.
  const q = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? "'" + s : s).replace(/"/g, '""')}"`;
  return "﻿" + [cols.map(q).join(","), ...rows.map(r => cols.map(c => q(cell(r[c]))).join(","))].join("\r\n");
}

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

function ProductCard({ p }: { p: Product }) {
  return (
    <article className="ac-item">
      <div className="ac-item-img">
        {/* eslint-disable-next-line @next/next/no-img-element -- product pictures come from the marketplace's own servers */}
        {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
        {p.discount ? <span className="ac-item-off">{p.discount}</span> : null}
      </div>
      <div className="ac-item-body">
        <h3 title={p.name}>{p.url ? <a href={p.url} target="_blank" rel="noreferrer">{p.name}</a> : p.name}</h3>
        <p className="ac-item-price"><b>{p.price}</b>{p.was ? <s>{p.was}</s> : null}</p>
        {p.rating || p.sold.length ? <p>{p.rating ? <span>★ {p.rating}{p.ratings ? ` (${p.ratings.toLocaleString("en-US")})` : ""}</span> : null}{p.sold.map(s => <span key={s}>{s}</span>)}</p> : null}
        {p.shop || p.location ? <p className="a-muted">{[p.shop, p.location].filter(Boolean).join(" · ")}</p> : null}
        {p.soldOut ? <p><span className="a-badge">Sold out</span></p> : null}
      </div>
    </article>
  );
}

export function ResultView({ result, name }: { result: unknown; name: string }) {
  const [chosen, setView] = useState<"cards" | "table" | "json">("cards");
  const rows = rowsOf(result);
  const products = rows.slice(0, 200).map(productOf).filter(p => p !== null);
  // Cards only when the rows really are products; anything else stays a table.
  const hasCards = products.length > 0 && products.length === Math.min(rows.length, 200);
  const view = !rows.length ? "json" : chosen === "cards" && !hasCards ? "table" : chosen;
  const cols = [...new Set(rows.slice(0, 200).flatMap(r => Object.keys(r)))];
  const single = rows.length === 1;
  return (
    <>
      <div className="a-actions" style={{ marginBottom: 12 }}>
        <span className="a-muted">{rows.length} row{rows.length === 1 ? "" : "s"}</span>
        {rows.length ? (["cards", "table", "json"] as const).filter(v => v !== "cards" || hasCards).map(v => (
          <button key={v} type="button" className={"a-btn sm" + (view === v ? " primary" : "")} aria-pressed={view === v} onClick={() => setView(v)}>{{ cards: "Products", table: "Table", json: "JSON" }[v]}</button>
        )) : null}
        <button type="button" className="a-btn sm" onClick={() => download(`${name}.json`, "application/json", JSON.stringify(result, null, 2))}>Download JSON</button>
        {rows.length ? <button type="button" className="a-btn sm" onClick={() => download(`${name}.csv`, "text/csv", csv(rows, cols))}>Download CSV</button> : null}
      </div>
      {view === "json" ? <pre className="ac-raw">{JSON.stringify(result, null, 2)}</pre> : view === "cards" ? (
        <div className="ac-items">{products.map((p, i) => <ProductCard key={i} p={p} />)}</div>
      ) : (
        <div className="ac-scroll">
          <table className="a-table ac-result">
            {single ? (
              <tbody>{cols.map(c => <tr key={c}><th>{c}</th><td>{cell(rows[0][c])}</td></tr>)}</tbody>
            ) : (
              <>
                <thead><tr>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
                <tbody>{rows.slice(0, 200).map((r, i) => <tr key={i}>{cols.map(c => <td key={c} title={cell(r[c]).slice(0, 500)}>{cell(r[c]).slice(0, 120)}</td>)}</tr>)}</tbody>
              </>
            )}
          </table>
        </div>
      )}
      {view !== "json" && rows.length > 200 ? <p className="a-muted">Showing the first 200 rows. The downloads include all of them.</p> : null}
    </>
  );
}
