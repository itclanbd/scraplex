"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { reduceMotion } from "@/lib/lex";
import { fmtNum } from "@/lib/util";

/* Behaviour shared by every page: Lex's eyes follow the pointer, count-ups and skill bars
   animate into view, and guide pages get a reading-progress bar. Re-runs after each navigation. */
export function SiteEffects() {
  const pathname = usePathname();

  useEffect(() => {
    if (reduceMotion()) return;
    let raf = 0, px = innerWidth / 2, py = innerHeight / 2;
    const look = () => {
      raf = 0;
      document.querySelectorAll<SVGElement>("svg.lex").forEach(svg => {
        const r = svg.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
        const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.5), d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 260) * 3.4;
        svg.style.setProperty("--ex", (dx / d * m).toFixed(2)); svg.style.setProperty("--ey", (dy / d * m).toFixed(2));
      });
    };
    const move = (e: PointerEvent) => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(look); };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);

  useEffect(() => {
    const cleanups: (() => void)[] = [];

    if (!reduceMotion()) {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target as HTMLElement; io.unobserve(el);
        if (el.dataset.count) {
          const to = +el.dataset.count, suffix = el.dataset.suffix || "", t0 = performance.now();
          const step = (now: number) => { const k = Math.min(1, (now - t0) / 1200), ease = 1 - Math.pow(1 - k, 3); el.textContent = fmtNum(to * ease) + suffix; if (k < 1) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        } else el.classList.add("go");
      }), { threshold: 0.4 });
      document.querySelectorAll("[data-count], .skill").forEach(el => io.observe(el));
      cleanups.push(() => io.disconnect());
    }

    const bar = document.querySelector<HTMLElement>(".read-bar i"), article = document.querySelector(".prose");
    if (bar && article) {
      const upd = () => {
        const r = article.getBoundingClientRect(), total = r.height - innerHeight * 0.6;
        bar.style.width = Math.max(0, Math.min(1, -r.top / Math.max(total, 1))) * 100 + "%";
      };
      addEventListener("scroll", upd, { passive: true }); upd();
      cleanups.push(() => removeEventListener("scroll", upd));
    }
    return () => cleanups.forEach(f => f());
  }, [pathname]);

  return null;
}
