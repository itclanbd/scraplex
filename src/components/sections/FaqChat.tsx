"use client";
import { useEffect, useRef, useState } from "react";
import { SectionHead } from "../site/Html";
import { lexMarkup, reduceMotion, say, sleep } from "@/lib/lex";
import { esc } from "@/lib/util";
import type { QA } from "@/lib/types";

/* "Ask Lex": tap a question, Lex types the answer into the thread. */
export function FaqChat({ d, secProps }: { d: any; secProps: Record<string, string> }) {
  const items: QA[] = d.items || [];
  const [asked, setAsked] = useState<Set<number>>(() => new Set([0]));
  const thread = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const bubble = (text: string, me: boolean) => {
    const t = thread.current!;
    const el = document.createElement("div"); el.className = "msg" + (me ? " me" : "");
    el.innerHTML = (me ? "" : lexMarkup()) + `<div class="bub"></div>`;
    (el.lastChild as HTMLElement).textContent = text;
    t.appendChild(el); t.scrollTop = t.scrollHeight;
    return el;
  };

  useEffect(() => {
    const t = thread.current; if (!t) return;
    t.innerHTML = "";
    if (d.greeting) bubble(d.greeting, false);
    if (items[0]) { bubble(items[0].q, true); bubble(items[0].a, false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ask = async (i: number) => {
    if (busy.current) return;
    busy.current = true;
    setAsked(s => new Set(s).add(i));
    const t = thread.current!, { q, a } = items[i];
    bubble(q, true);
    const typing = document.createElement("div"); typing.className = "msg";
    typing.innerHTML = lexMarkup("working") + '<div class="bub typing"><i></i><i></i><i></i></div>';
    t.appendChild(typing); t.scrollTop = t.scrollHeight;
    await sleep(reduceMotion() ? 0 : 750);
    typing.remove();
    const m = bubble("", false);
    await say(m.lastChild as HTMLElement, a, 12);
    t.scrollTop = t.scrollHeight;
    busy.current = false;
  };

  return (
    <section className="section" {...secProps}>
      <div className="wrap faq">
        <div style={{ display: "grid", gap: 22 }}>
          <SectionHead eyebrow={d.eyebrow} title={d.title} lede={d.lede} style={{ marginBottom: 0 }} />
          <div className="qs">
            {items.map((f, i) => <button key={i} className={"q" + (asked.has(i) ? " asked" : "")} type="button" onClick={() => ask(i)}>{f.q}</button>)}
          </div>
        </div>
        {/* Server-rendered answers so the content is readable without JavaScript; replaced by the chat on load. */}
        <div className="thread" ref={thread} aria-live="polite"
          dangerouslySetInnerHTML={{ __html: items.map(f => `<div class="msg"><div class="bub"><b>${esc(f.q)}</b><br>${esc(f.a)}</div></div>`).join("") }} />
      </div>
    </section>
  );
}
