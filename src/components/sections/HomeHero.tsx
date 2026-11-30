"use client";
/* Home hero: Lex reads product cards one by one and fills the spreadsheet. */
import { useEffect, useRef } from "react";
import { Lex } from "../site/Lex";
import { Btn } from "../site/Btn";
import { inline, esc, fmtNum } from "@/lib/util";
import { reduceMotion, say, sleep } from "@/lib/lex";
import type { Link } from "@/lib/types";

interface Product { title: string; price: number; discount: number; seller: string; rating: string; sold: string }
export interface HomeHeroData {
  say: string; title: string; lede: string; buttons: Link[]; stats: string[];
  scene_url: string; scene_keyword: string; scene_file: string; currency: string; columns: string[];
  products: Product[]; lines: string[]; exports: string[];
}

const HUES = ["#9CC3AE", "#E9C46A", "#A9B8E0", "#E6A6A1", "#C7B4E2", "#9FD0D6"];
export const productArt = (i: number, dark: boolean) =>
  `<svg viewBox="0 0 60 42" aria-hidden="true"><rect width="60" height="42" rx="5" fill="${HUES[i % HUES.length]}"/><g fill="${dark ? "#18201C" : "#FFFFFF"}" stroke="#18201C" stroke-width="1.2"><ellipse cx="22" cy="18" rx="7" ry="8.5"/><rect x="19.5" y="22" width="5" height="13" rx="2.5"/><ellipse cx="38" cy="18" rx="7" ry="8.5"/><rect x="35.5" y="22" width="5" height="13" rx="2.5"/></g></svg>`;

const CANCEL = Symbol("cancel");
const rel = (el: Element, box: Element) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
const rowHtml = (p: Product, i: number) => `<td class="rn">${i + 1}</td><td>${esc(p.title)}</td><td class="sel">${p.price}</td><td>${p.discount}</td><td>${esc(p.seller)}</td><td>${esc(p.rating)}</td><td>${esc(p.sold)}</td>`;

export function HomeHero({ d, secProps }: { d: HomeHeroData; secProps: Record<string, string> }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const products = d.products || [];
  const cur = d.currency || "";

  useEffect(() => {
    const scene = sceneRef.current; if (!scene || reduceMotion() || !products.length) return;
    const section = scene.closest("section")!;
    const q = (r: string) => scene.querySelector<HTMLElement>(`[data-r="${r}"]`)!;
    const body = q("tbody"), ret = q("reticle"), ex = q("exports"), count = q("count"), hSay = section.querySelector<HTMLElement>("[data-r=hero-say]");
    const cards = [...scene.querySelectorAll<HTMLElement>(".pc")];
    let vis = false, tok = 0, alive = true;
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: 0.25 });
    io.observe(section);
    const wait = async (ms: number, t: number) => { await sleep(ms); while (!vis && t === tok && alive) await sleep(200); if (t !== tok || !alive) throw CANCEL; };
    const lines = d.lines || [];
    const onResize = () => ret.classList.remove("on");
    addEventListener("resize", onResize);

    (async () => {
      const t = ++tok;
      try {
        await wait(1800, t);
        for (;;) {
          body.innerHTML = ""; ex.classList.remove("on"); count.textContent = "0 rows";
          cards.forEach(c => c.classList.remove("done", "reading"));
          if (lines[0]) say(hSay, lines[0]);
          await wait(700, t);
          for (let i = 0; i < cards.length; i++) {
            const c = cards[i], r = rel(c, scene);
            Object.assign(ret.style, { left: r.x - 5 + "px", top: r.y - 5 + "px", width: r.w + 10 + "px", height: r.h + 10 + "px" });
            ret.classList.add("on"); c.classList.add("reading");
            if (i === 2 && lines[1]) say(hSay, lines[1]);
            await wait(420, t);
            const tr = document.createElement("tr"); tr.className = "hide"; tr.innerHTML = rowHtml(products[i], i); body.appendChild(tr);
            const from = rel(c.querySelector(".pc-price")!, scene), to = rel(tr.children[2], scene);
            const chip = document.createElement("div"); chip.className = "fly"; chip.textContent = cur + fmtNum(products[i].price); scene.appendChild(chip);
            const a = chip.animate([
              { transform: `translate(${from.x}px,${from.y}px) scale(1)`, opacity: 1 },
              { transform: `translate(${(from.x + to.x) / 2 + 30}px,${Math.min(from.y, to.y) - 30}px) scale(1.15)`, opacity: 1, offset: 0.45 },
              { transform: `translate(${to.x + 4}px,${to.y + 2}px) scale(.85)`, opacity: 0.9 },
            ], { duration: 720, easing: "cubic-bezier(.5,0,.25,1)" });
            try { await a.finished; } catch {}
            chip.remove(); tr.className = "new"; count.textContent = (i + 1) + (i ? " rows" : " row");
            c.classList.remove("reading"); c.classList.add("done");
            await wait(160, t);
          }
          ret.classList.remove("on");
          ex.classList.add("on");
          if (lines[2]) say(hSay, lines[2]);
          await wait(3800, t);
        }
      } catch (e) { if (e !== CANCEL) throw e; }
    })();
    return () => { alive = false; tok++; io.disconnect(); removeEventListener("resize", onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cols = d.columns?.length ? d.columns : ["title", "price", "discountPct", "sellerName", "rating", "soldCount"];
  return (
    <section className="hero" {...secProps}>
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <div className="hero-talk">
            <Lex className="lex-float" label="Lex, the Scraplex bot" />
            <div className="say" data-r="hero-say" aria-live="polite">{d.say}</div>
          </div>
          <h1 dangerouslySetInnerHTML={{ __html: inline(d.title) }} />
          <p className="lede">{d.lede}</p>
          {d.buttons?.length ? <div className="btn-row">{d.buttons.map((b, i) => <Btn key={i} link={b} />)}</div> : null}
          {d.stats?.length ? <div className="hero-stats">{d.stats.map((s, i) => <span key={i} dangerouslySetInnerHTML={{ __html: inline(s, "<b>", "</b>") }} />)}</div> : null}
        </div>

        <div className="scene" ref={sceneRef} aria-label="Animation: Lex reads products and fills a spreadsheet">
          <div className="browser">
            <div className="b-bar"><div className="b-dots"><i></i><i></i><i></i></div><div className="b-url">{d.scene_url}<b>{d.scene_keyword}</b></div></div>
            <div className="p-grid">
              {products.map((p, i) => (
                <div className="pc" key={i}>
                  <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: productArt(i, i % 3 === 1) }} />
                  <div className="pc-t">{p.title}</div>
                  <div className="pc-row"><span className="pc-price">{cur}{fmtNum(p.price)}</span><span>-{p.discount}%</span></div>
                  <div className="pc-row"><span>★ {p.rating}</span><span>{p.sold} sold</span></div>
                </div>
              ))}
            </div>
          </div>
          <div className="reticle" data-r="reticle"></div>
          <div className="sheet">
            <div className="sheet-top"><span>{d.scene_file}</span><span className="num" data-r="count">{products.length} rows</span></div>
            <div className="sheet-scroll">
              <table className="grid">
                <thead><tr><th className="rn">#</th>{cols.map((c, i) => <th key={i} className={i === 1 ? "sel" : undefined}>{c}</th>)}</tr></thead>
                <tbody data-r="tbody" dangerouslySetInnerHTML={{ __html: products.map((p, i) => `<tr>${rowHtml(p, i)}</tr>`).join("") }} />
              </table>
            </div>
            <div className="exports on" data-r="exports">{(d.exports || []).map((x, i) => <span key={i}>{x}</span>)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
