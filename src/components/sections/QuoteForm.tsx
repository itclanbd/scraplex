"use client";
import { useEffect, useRef, useState } from "react";
import { Lex } from "../site/Lex";
import { reduceMotion } from "@/lib/lex";
import { fill } from "@/lib/util";

type Msg = { id: number; me?: boolean; warn?: boolean; tmp?: boolean; node: React.ReactNode };

/* Free-pilot request form. Submissions are saved as leads and listed in the CMS. */
export function QuoteForm({ d, secProps }: { d: any; secProps: Record<string, string> }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [sending, setSending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (location.hash === "#quote") setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("[name=name]")?.focus({ preventScroll: true }), 400);
  }, []);

  const add = (m: Omit<Msg, "id">) => setMsgs(list => [...list.filter(x => !x.tmp), { ...m, id: nextId.current++ }]);

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (sending) return;
    const form = ev.currentTarget, fd = new FormData(form);
    const v = (k: string) => String(fd.get(k) || "").trim();
    const missing = ["name", "email", "sites"].filter(k => !v(k));
    if (missing.length) {
      add({ warn: true, tmp: true, node: "Add your name, work email and the site you need, then send again." });
      form.querySelector<HTMLInputElement>(`[name=${missing[0]}]`)?.focus(); return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) {
      add({ warn: true, tmp: true, node: "That email address looks incomplete. Check it and send again." });
      form.querySelector<HTMLInputElement>("[name=email]")?.focus(); return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fd.entries()), page: location.pathname }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) { add({ warn: true, tmp: true, node: out.error || "That didn't send. Please try again in a minute." }); return; }
      add({ me: true, node: <><b>{v("name")}</b> · {v("email")}<br />{v("sites")}{v("fields") ? <><br />{v("fields")}</> : null}<br /><small>{v("frequency")} · {v("budget")}</small></> });
      const first = v("name").split(" ")[0];
      setTimeout(() => add({ node: fill(d.success_text || "Thanks, {name}. We'll be in touch.", { name: first }) }), reduceMotion() ? 0 : 600);
      form.reset();
    } finally { setSending(false); }
  }

  return (
    <section className="section" {...secProps}>
      <div className="wrap">
        <div className="ask" style={{ marginTop: 0 }}>
          <div className="ask-copy">
            {d.eyebrow ? <span className="eyebrow">{d.eyebrow}</span> : null}
            <h2>{d.title}</h2>
            {d.lede ? <p className="lede">{d.lede}</p> : null}
            {d.bullets?.length ? <ul className="ticks-list">{d.bullets.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul> : null}
          </div>
          <div className="chatbox">
            <div className="msg"><Lex /><div className="bub">{d.bot_text}</div></div>
            {msgs.map(m => (
              <div key={m.id} className={"msg" + (m.me ? " me" : "") + (m.warn ? " warn" : "")}>{m.me ? null : <Lex />}<div className="bub">{m.node}</div></div>
            ))}
            <form ref={formRef} className="qform" noValidate onSubmit={submit}>
              <div className="two">
                <label>Your name<input name="name" required autoComplete="name" placeholder="Full name" maxLength={200} /></label>
                <label>Work email<input name="email" type="email" required autoComplete="email" placeholder="you@company.com" maxLength={320} /></label>
              </div>
              <label>Site or sites to scrape<input name="sites" required placeholder="amazon.com, zillow.com" autoComplete="off" maxLength={2000} /></label>
              <label>Data you need<textarea name="fields" rows={3} placeholder="Product title, price, seller, stock" maxLength={5000} /></label>
              <div className="two">
                <label>How often<select name="frequency">{(d.frequencies || []).map((o: string) => <option key={o}>{o}</option>)}</select></label>
                <label>Budget<select name="budget">{(d.budgets || []).map((o: string) => <option key={o}>{o}</option>)}</select></label>
              </div>
              <input name="company_website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
              <button className="btn btn-mark" type="submit" disabled={sending}>{sending ? "Sending…" : d.submit_label}</button>
              {d.note ? <span className="preview-note">{d.note}</span> : null}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
