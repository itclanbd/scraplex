"use client";
import { useEffect, useRef, useState } from "react";
import { Lex } from "./Lex";
import { SmartLink } from "./Btn";
import { say } from "@/lib/lex";
import type { Tip } from "@/lib/types";

export interface SectionTip { anchor: string; tip?: Tip | null; hide?: boolean }

/* Lex's floating tip. With section tips (the home page) it follows the section on screen
   and marks the matching nav link; otherwise it shows the page tip once the visitor scrolls. */
export function Dock({ pageTip, sectionTips = [] }: { pageTip?: Tip | null; sectionTips?: SectionTip[] }) {
  const sectionMode = sectionTips.some(s => s.tip?.text);
  const [off, setOff] = useState(true);
  const [min, setMinState] = useState(false);
  const [act, setAct] = useState<Tip | null>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const minRef = useRef(false);
  const tipsKey = JSON.stringify(sectionTips);

  useEffect(() => {
    try { minRef.current = localStorage.getItem("lex-min") === "1"; } catch {}
    setMinState(minRef.current);
  }, []);
  const setMin = (v: boolean) => {
    minRef.current = v; setMinState(v);
    try { localStorage.setItem("lex-min", v ? "1" : "0"); } catch {}
  };
  const show = (text: string, speed = 18) => {
    if (minRef.current) { if (textRef.current) textRef.current.textContent = text; }
    else say(textRef.current, text, speed);
  };

  useEffect(() => {
    if (sectionMode || !pageTip?.text) return;
    let shown = false;
    setAct(pageTip.label && pageTip.href ? pageTip : null);
    const check = () => {
      const on = scrollY > 320; setOff(!on);
      if (on && !shown) { shown = true; show(pageTip.text); }
    };
    addEventListener("scroll", check, { passive: true }); check();
    return () => removeEventListener("scroll", check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionMode, pageTip?.text, pageTip?.label, pageTip?.href]);

  useEffect(() => {
    if (!sectionMode) return;
    const map = new Map(sectionTips.map(s => [s.anchor, s]));
    let last = "";
    const links = [...document.querySelectorAll<HTMLAnchorElement>(".nav a[data-nav]")];
    const orig = links.map(a => a.getAttribute("aria-current"));
    const obs = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const id = (e.target as HTMLElement).dataset.sec || "";
      links.forEach(a => a.setAttribute("aria-current", a.dataset.nav === id ? "true" : "false"));
      const s = map.get(id);
      setOff(!!s?.hide);
      if (s?.tip?.text && id !== last) {
        last = id;
        show(s.tip.text);
        setAct(s.tip.label && s.tip.href ? s.tip : null);
      }
    }), { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("[data-sec]").forEach(el => obs.observe(el));
    return () => {
      obs.disconnect();
      links.forEach((a, i) => (orig[i] == null ? a.removeAttribute("aria-current") : a.setAttribute("aria-current", orig[i]!)));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionMode, tipsKey]);

  if (!sectionMode && !pageTip?.text) return null;
  return (
    <div className={"dock" + (off ? " off" : "") + (min ? " min" : "")} aria-live="polite">
      <div className="say">
        <span ref={textRef} /><br />
        <span>{act ? <SmartLink href={act.href!}>{act.label}</SmartLink> : null}</span>
        <button className="dock-x" type="button" aria-label="Hide Lex's tips" onClick={() => setMin(true)}>×</button>
      </div>
      <button className="dock-bot" type="button" aria-label="Show Lex's tips" onClick={() => {
        const next = !minRef.current; setMin(next);
        if (!next) say(textRef.current, textRef.current?.textContent || pageTip?.text || "Hi again.", 14);
      }}><Lex /></button>
    </div>
  );
}
