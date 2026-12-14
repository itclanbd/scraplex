"use client";
/* Demo console shared by the home page and every scraper page.
   It types the input, presses Start, streams the run log, fills the results and exports them.
   Sample data only (each scraper's demo data in the CMS). */
import { useEffect, useRef, useState } from "react";
import { Lex } from "../site/Lex";
import { Img } from "../site/Img";
import { reduceMotion, say, sleep } from "@/lib/lex";
import { priceLabel, scraperCreditRate, unitLabel } from "@/lib/site";
import { esc, fmtNum } from "@/lib/util";
import type { DemoData } from "@/lib/types";

export interface DemoScraper {
  slug: string; name: string; short_name: string; cat: string; price: number; unit: string; run_on_platform: boolean; cost_per_record?: number | null; icon_url: string; demo: DemoData;
}

const CANCEL = Symbol("cancel");
/* Both charge by the number of results: Apify in dollars, a platform run in credits per record. */
const costAt = (s: DemoScraper, n: number) => (s.run_on_platform
  ? (n ? priceLabel({ ...s, cost_per_record: Math.round(n * scraperCreditRate(s) * 1000) / 1000 }) : "0 credits") : "$" + (n * s.price / 1000).toFixed(3));
const total = (s: DemoScraper) => s.demo.log.length ? s.demo.log[s.demo.log.length - 1].count : 0;
const rel = (el: Element, box: Element) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

const H = {
  inputs: (s: DemoScraper, filled: boolean) => s.demo.input.map(({ key, value }) => `<div class="kv"><span class="k">${esc(key)}</span><span class="v">${filled ? esc(value) : ""}</span></div>`).join(""),
  log: (s: DemoScraper) => s.demo.log.map(({ line }, i) => `<li class="${i === s.demo.log.length - 1 ? "ok" : ""}">${esc(line)}</li>`).join(""),
  thead: (s: DemoScraper) => `<tr><th class="rn">#</th>${s.demo.cols.map((c, j) => `<th class="${j === s.demo.sel ? "sel" : ""}">${esc(c)}</th>`).join("")}</tr>`,
  row: (s: DemoScraper, r: string[], i: number) => `<td class="rn">${i + 1}</td>` + r.map((v, j) => `<td class="${j === s.demo.sel ? "sel" : ""}${j === s.demo.wrap ? " wrapcell" : ""}">${esc(v)}</td>`).join(""),
  rows: (s: DemoScraper) => s.demo.rows.map((r, i) => `<tr>${H.row(s, r, i)}</tr>`).join(""),
};

function countTo(el: HTMLElement, from: number, to: number, ms: number, fmt: (n: number) => string) {
  const t0 = performance.now();
  const step = (now: number) => { const k = Math.min(1, (now - t0) / ms); el.textContent = fmt(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

interface Props {
  scrapers: DemoScraper[];
  initialSlug?: string;
  /** Show the scraper picker (home page) with this note under it. */
  picker?: { note: string };
  autoAdvance?: boolean;
  loop?: boolean;
}

export function DemoConsole({ scrapers, initialSlug, picker, autoAdvance = false, loop = false }: Props) {
  const S = scrapers.filter(s => s.demo?.input && s.demo?.log?.length);
  const first = Math.max(0, S.findIndex(s => s.slug === initialSlug));
  const [cur, setCur] = useState(first);
  const conRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ select: (i: number, byUser: boolean) => void } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // The picker shows four scrapers and scrolls to the rest: down on wide screens, sideways on narrow ones.
  // data-more keeps the edge faded while there is something further along.
  useEffect(() => {
    const list = listRef.current; if (!list) return;
    const update = () => {
      const left = list.scrollWidth - list.clientWidth - list.scrollLeft, down = list.scrollHeight - list.clientHeight - list.scrollTop;
      list.toggleAttribute("data-more", Math.max(left, down) > 12);
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { list.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);

  // Keep the running scraper in view. Scrolls the list only, never the page.
  useEffect(() => {
    const list = listRef.current, el = list?.children[cur];
    if (!list || !el) return;
    const a = el.getBoundingClientRect(), b = list.getBoundingClientRect();
    const past = (start: number, end: number, from: number, to: number) => (start < from ? start - from : end > to ? end - to : 0);
    const top = past(a.top, a.bottom, b.top, b.bottom - 36), left = past(a.left, a.right, b.left, b.right - 36);
    if (top || left) list.scrollBy({ top, left, behavior: reduceMotion() ? "auto" : "smooth" });
  }, [cur]);

  useEffect(() => {
    const con = conRef.current; if (!con || !S.length) return;
    const q = <T extends Element = HTMLElement>(r: string) => con.querySelector(`[data-r="${r}"]`) as unknown as T;
    const qa = (sel: string) => [...con.querySelectorAll<HTMLElement>(sel)];
    const C = {
      title: q("title"), status: q("status"), steps: qa('[data-r="stepper"] li'), inputs: q("inputs"), start: q("start"), log: q("log"),
      bar: q("bar"), rows: q("rows"), cost: q("cost"), thead: q("thead"), tbody: q("tbody"), toast: q("toast"), narr: q("narr"),
      lex: q<SVGElement>("lex-wrap").querySelector("svg") as SVGElement, pause: q("pause"), replay: q("replay"), cursor: q<SVGElement>("cursor"), csv: q("csv"),
    };
    const reduce = reduceMotion();
    let curI = first, runTok = 0, paused = false, userPicked = false, started = false, visible = false, alive = true;

    const wait = async (ms: number, t: number) => { await sleep(ms); while ((paused || !visible) && t === runTok && alive) await sleep(150); if (t !== runTok || !alive) throw CANCEL; };
    const setStatus = (txt: string, cls: string) => { C.status.textContent = txt; C.status.className = "status " + cls; };
    const setStep = (n: number) => C.steps.forEach((li, i) => { li.className = i < n ? "past" : i === n ? "on" : ""; });

    function setup(s: DemoScraper) {
      C.title.textContent = "scraplex / " + s.slug;
      C.inputs.innerHTML = H.inputs(s, false);
      C.log.innerHTML = ""; C.bar.style.transition = "none"; C.bar.style.width = "0"; void C.bar.offsetWidth; C.bar.style.transition = "";
      C.rows.textContent = "0"; C.cost.textContent = costAt(s, 0);
      C.thead.innerHTML = H.thead(s); C.tbody.innerHTML = ""; C.toast.classList.remove("on"); C.lex.classList.remove("working");
      qa("[data-x]").forEach(b => b.classList.remove("pressed"));
    }
    function renderFinal(s: DemoScraper) {
      setup(s);
      C.inputs.innerHTML = H.inputs(s, true);
      C.log.innerHTML = H.log(s);
      const n = total(s);
      C.bar.style.width = "100%"; C.rows.textContent = fmtNum(n); C.cost.textContent = costAt(s, n);
      C.tbody.innerHTML = H.rows(s);
      setStep(4); setStatus("Done", "done");
      C.narr.textContent = s.demo.result;
    }
    async function moveTo(el: Element, t: number, dx = 0.5, dy = 0.6) {
      const r = rel(el, con!);
      C.cursor.style.transform = `translate(${r.x + r.w * dx}px, ${r.y + r.h * dy}px)`;
      await wait(680, t);
    }
    async function click(el: Element, t: number) {
      C.cursor.classList.remove("click"); void (C.cursor as any).offsetWidth; C.cursor.classList.add("click");
      el.classList.add("pressed"); await wait(180, t); el.classList.remove("pressed");
    }
    async function run(i: number) {
      const t = ++runTok, s = S[i];
      if (reduce) { renderFinal(s); return; }
      try {
        setup(s); setStep(0); setStatus("Typing", "typing");
        say(C.narr, "Step 1, the input. I'll fill it in for you.");
        const vals = qa(".v");
        for (let k = 0; k < vals.length; k++) {
          await moveTo(vals[k], t, 0.15, 0.55);
          vals[k].classList.add("focus");
          const txt = s.demo.input[k].value;
          for (let c = 1; c <= txt.length; c++) { vals[k].textContent = txt.slice(0, c); await wait(34, t); }
          vals[k].classList.remove("focus");
        }
        await moveTo(C.start, t); await click(C.start, t);
        setStep(1); setStatus("Running", "run"); C.lex.classList.add("working");
        say(C.narr, "Step 2, the run. I open the pages and read every item.");
        let prev = 0; const n = total(s);
        for (let k = 0; k < s.demo.log.length; k++) {
          const { line, count } = s.demo.log[k];
          const li = document.createElement("li"); li.textContent = line; if (k === s.demo.log.length - 1) li.className = "ok"; C.log.appendChild(li);
          C.bar.style.width = ((k + 1) / s.demo.log.length * 100) + "%";
          if (count !== prev) {
            countTo(C.rows, prev, count, 420, fmtNum);
            if (s.run_on_platform) C.cost.textContent = costAt(s, count);
            else countTo(C.cost, prev * s.price / 1000, count * s.price / 1000, 420, v => "$" + v.toFixed(3));
            prev = count;
          }
          await wait(560, t);
        }
        C.lex.classList.remove("working");
        setStep(2); setStatus("Done", "done");
        say(C.narr, "Step 3, the results. " + s.demo.result);
        for (let k = 0; k < s.demo.rows.length; k++) {
          const tr = document.createElement("tr"); tr.className = "new"; tr.innerHTML = H.row(s, s.demo.rows[k], k); C.tbody.appendChild(tr);
          await wait(300, t);
        }
        await wait(900, t);
        setStep(3);
        say(C.narr, s.run_on_platform ? "Step 4, export. Download it as CSV or JSON." : "Step 4, export. CSV, Excel, JSON, Google Sheets, or the Apify API.");
        await moveTo(C.csv, t); await click(C.csv, t);
        C.toast.textContent = "dataset.csv · " + fmtNum(n) + " rows ready"; C.toast.classList.add("on");
        await wait(900, t); setStep(4);
        C.cursor.style.transform = `translate(${con!.clientWidth - 40}px, ${con!.clientHeight - 30}px)`;
        await wait(loop ? 6000 : 4200, t);
        if (autoAdvance && !userPicked) select((i + 1) % S.length, false);
        else if (loop) run(i);
      } catch (e) { if (e !== CANCEL) throw e; }
    }
    function select(i: number, byUser: boolean) {
      curI = i; setCur(i); if (byUser) userPicked = true;
      paused = false; C.pause.textContent = "Pause";
      started = true; run(i);
    }
    const onPause = () => { paused = !paused; C.pause.textContent = paused ? "Play" : "Pause"; };
    const onReplay = () => select(curI, true);
    C.pause.addEventListener("click", onPause);
    C.replay.addEventListener("click", onReplay);
    api.current = { select };

    const section = con.closest("section") || con;
    const io = new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (visible && !started && !reduce) { started = true; run(curI); }
    }, { threshold: 0.25 });
    io.observe(section);

    return () => {
      alive = false; runTok++; io.disconnect(); api.current = null;
      C.pause.removeEventListener("click", onPause); C.replay.removeEventListener("click", onReplay);
    };
    // Runs once per mount; the scraper list comes from the server and doesn't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!S.length) return null;
  const s0 = S[first], n0 = total(s0);
  const sc = S[cur] || s0;
  const consoleEl = (
    <div className="console" ref={conRef}>
      <div className="c-bar">
        <div className="b-dots"><i></i><i></i><i></i></div>
        <div className="c-title" data-r="title">scraplex / {s0.slug}</div>
        <span className="status done" data-r="status">Done</span>
      </div>
      <ol className="stepper" data-r="stepper">
        <li className="past">Input</li><li className="past">Run</li><li className="past">Results</li><li className="past">Export</li>
      </ol>
      <div className="c-body">
        <div className="c-pane">
          <span className="c-label">Input</span>
          <div data-r="inputs" style={{ display: "grid", gap: 9 }} dangerouslySetInnerHTML={{ __html: H.inputs(s0, true) }} />
          <button className="btn btn-ink btn-sm c-start" data-r="start" type="button" tabIndex={-1}>Start</button>
        </div>
        <div className="c-pane">
          <span className="c-label">Run log</span>
          <ul className="log" data-r="log" dangerouslySetInnerHTML={{ __html: H.log(s0) }} />
          <div className="prog"><i data-r="bar" style={{ width: "100%" }}></i></div>
          <div className="counters">
            <div className="counter"><span>results</span><b data-r="rows">{fmtNum(n0)}</b></div>
            <div className="counter"><span>cost so far</span><b data-r="cost">{costAt(s0, n0)}</b></div>
          </div>
        </div>
      </div>
      <div className="c-results">
        <span className="c-label">Results</span>
        <div className="sheet-scroll"><table className="grid"><thead data-r="thead" dangerouslySetInnerHTML={{ __html: H.thead(s0) }} /><tbody data-r="tbody" dangerouslySetInnerHTML={{ __html: H.rows(s0) }} /></table></div>
      </div>
      <div className="c-export">
        <button type="button" tabIndex={-1} data-x="csv" data-r="csv">CSV</button>
        <button type="button" tabIndex={-1} data-x="xlsx" hidden={sc.run_on_platform}>Excel</button>
        <button type="button" tabIndex={-1} data-x="json">JSON</button>
        <button type="button" tabIndex={-1} data-x="sheets" hidden={sc.run_on_platform}>Google Sheets</button>
        <span className="toast" data-r="toast"></span>
      </div>
      <div className="c-narr">
        <span data-r="lex-wrap" style={{ display: "contents" }}><Lex /></span>
        <p data-r="narr" aria-live="polite">{s0.demo.result}</p>
        <div className="c-ctrl">
          <button type="button" data-r="pause">Pause</button>
          <button type="button" data-r="replay">Replay</button>
        </div>
      </div>
      <svg className="cursor" data-r="cursor" viewBox="0 0 22 26" aria-hidden="true"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15 L17.5 15 Z" /></svg>
    </div>
  );

  if (!picker) return consoleEl;
  return (
    <div className="studio">
      <div className="picker" role="group" aria-label="Choose a scraper to demo">
        <div className="picker-list" ref={listRef}>
          {S.map((s, i) => (
            <button key={s.slug} className="pick" type="button" aria-pressed={i === cur} onClick={() => api.current?.select(i, true)}>
              <span className={`sym icon cat-${s.cat}`}><Img src={s.icon_url} alt="" width={46} height={46} /></span>
              <span><b>{s.short_name}</b><small>{priceLabel(s)} {unitLabel(s)}</small></span>
            </button>
          ))}
        </div>
        <p className="picker-note">{picker.note}<br /><a className="picker-link" href={`/scrapers/${sc.slug}`}>Open the {sc.short_name} page →</a></p>
      </div>
      {consoleEl}
    </div>
  );
}
