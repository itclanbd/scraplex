"use client";
import { useEffect, useRef } from "react";
import { reduceMotion } from "@/lib/lex";

/* Lights one source and one destination at a time while the diagram is on screen. */
export function PipeAnimator({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pipe = ref.current; if (!pipe) return;
    const ins = [...pipe.querySelectorAll(".pipe-col:not(.out) .node")], outs = [...pipe.querySelectorAll(".pipe-col.out .node")];
    let i = 0, vis = false;
    const light = () => {
      ins.forEach((n, k) => n.classList.toggle("lit", k === i % ins.length));
      outs.forEach((n, k) => n.classList.toggle("lit", k === (i + 1) % outs.length));
    };
    light();
    if (reduceMotion()) return;
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; });
    io.observe(pipe);
    const iv = setInterval(() => { if (vis) { i++; light(); } }, 1800);
    return () => { io.disconnect(); clearInterval(iv); };
  }, []);
  return <div className="pipe" ref={ref}>{children}</div>;
}
