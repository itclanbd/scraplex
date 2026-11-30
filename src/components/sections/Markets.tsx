"use client";
import { useEffect, useRef, useState } from "react";
import { SectionHead } from "../site/Html";
import { productArt } from "./HomeHero";
import { reduceMotion } from "@/lib/lex";
import { esc, fmtNum } from "@/lib/util";

interface Market { cc: string; domain: string; currency: string; symbol: string; price: number; old: number }

function countTo(el: HTMLElement, from: number, to: number, ms: number, fmt: (n: number) => string) {
  const t0 = performance.now();
  const step = (now: number) => { const k = Math.min(1, (now - t0) / ms); el.textContent = fmt(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const swap = (el: HTMLElement | null) => { if (!el) return; el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); };

export function Markets({ d, secProps }: { d: any; secProps: Record<string, string> }) {
  const MK: Market[] = d.markets || [];
  const [cur, setCur] = useState(0);
  const touched = useRef(false), priceRef = useRef<HTMLDivElement>(null), urlRef = useRef<HTMLDivElement>(null), codeRef = useRef<HTMLSpanElement>(null);
  const lastPrice = useRef(MK[0]?.price || 0), first = useRef(true), secRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const m = MK[cur]; if (!m) return;
    swap(urlRef.current); swap(codeRef.current);
    const el = priceRef.current!, from = lastPrice.current; lastPrice.current = m.price;
    if (reduceMotion()) el.textContent = m.symbol + fmtNum(m.price);
    else countTo(el, from, m.price, 600, v => m.symbol + fmtNum(v));
  }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (reduceMotion() || MK.length < 2) return;
    let vis = false;
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { threshold: 0.25 });
    io.observe(secRef.current!);
    const iv = setInterval(() => { if (!touched.current && vis) setCur(c => (c + 1) % MK.length); }, 2600);
    return () => { io.disconnect(); clearInterval(iv); };
  }, [MK.length]);

  const m = MK[cur] || MK[0];
  if (!m) return null;
  return (
    <section className="section" ref={secRef} {...secProps}>
      <div className="wrap markets">
        <div>
          <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} style={{ marginBottom: 0 }} />
          <div className="flags" role="group" aria-label="Choose a market">
            {MK.map((x, i) => (
              <button key={x.cc} className="flag" type="button" aria-pressed={i === cur} onClick={() => { touched.current = true; setCur(i); }}>
                <b>{x.cc}</b><span>{x.currency}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="mk-stage">
          <div className="browser">
            <div className="b-bar"><div className="b-dots"><i></i><i></i><i></i></div><div className="b-url" ref={urlRef}>{m.domain}{d.product_path}</div></div>
            <div className="mk-card">
              <div dangerouslySetInnerHTML={{ __html: productArt(0, false) }} />
              <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
                <span className="muted" style={{ fontSize: 14 }}>{d.product_name}</span>
                <div className="mk-price" ref={priceRef} dangerouslySetInnerHTML={{ __html: esc(MK[0].symbol + fmtNum(MK[0].price)) }} />
                <div><span className="mk-old">{m.symbol}{fmtNum(m.old)}</span>{d.badge ? <span className="mk-badge">{d.badge}</span> : null}</div>
                <span className="muted mono" style={{ fontSize: 12 }}>currency: {m.currency} · example price</span>
              </div>
            </div>
          </div>
          <div className="code" aria-label="Scraper input">{"{"}<br />&nbsp;&nbsp;<span className="k">&quot;country_domain&quot;:</span> <span className="v" ref={codeRef}>&quot;{m.cc.toLowerCase()}&quot;</span>,<br />&nbsp;&nbsp;<span className="k">&quot;search_keywords&quot;:</span> <span className="v">[&quot;{d.keyword}&quot;]</span><br />{"}"}</div>
        </div>
      </div>
    </section>
  );
}
