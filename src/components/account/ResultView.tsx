"use client";
import { useState } from "react";

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);
const cell = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** The list inside an API answer, or the answer itself as one row. */
function rowsOf(result: unknown): Row[] {
  if (Array.isArray(result)) return result.filter(isRow);
  if (!isRow(result)) return [];
  for (const v of Object.values(result)) {
    if (Array.isArray(v) && v.length && v.every(isRow)) return v;
    if (isRow(v)) { const inner = Object.values(v).find(x => Array.isArray(x) && x.length && x.every(isRow)); if (inner) return inner as Row[]; }
  }
  return [result];
}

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

export function ResultView({ result, name }: { result: unknown; name: string }) {
  const [raw, setRaw] = useState(false);
  const rows = rowsOf(result);
  const cols = [...new Set(rows.slice(0, 200).flatMap(r => Object.keys(r)))];
  const single = rows.length === 1;
  return (
    <>
      <div className="a-actions" style={{ marginBottom: 12 }}>
        <span className="a-muted">{rows.length} row{rows.length === 1 ? "" : "s"}</span>
        <button type="button" className="a-btn sm" onClick={() => setRaw(v => !v)}>{raw ? "Show table" : "Show JSON"}</button>
        <button type="button" className="a-btn sm" onClick={() => download(`${name}.json`, "application/json", JSON.stringify(result, null, 2))}>Download JSON</button>
        {rows.length ? <button type="button" className="a-btn sm" onClick={() => download(`${name}.csv`, "text/csv", csv(rows, cols))}>Download CSV</button> : null}
      </div>
      {raw || !rows.length ? <pre className="ac-raw">{JSON.stringify(result, null, 2)}</pre> : (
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
      {!raw && rows.length > 200 ? <p className="a-muted">Showing the first 200 rows. The downloads include all of them.</p> : null}
    </>
  );
}
