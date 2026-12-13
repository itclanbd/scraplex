"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SmartLink } from "./Btn";
import { reduceMotion } from "@/lib/lex";
import type { Link, MenuItem } from "@/lib/types";

const secKey = (href: string) => (href.includes("#") ? href.split("#")[1] : href.split("/").filter(Boolean).pop() || "");
const pathOf = (href: string) => href.split("#")[0];

function isActive(item: MenuItem, pathname: string) {
  if (!item.href || item.href.includes("#") || !item.href.startsWith("/")) return false;
  const p = pathOf(item.href);
  return p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/");
}

export function Header({ items, siteName, brandMark, cta }: { items: MenuItem[]; siteName: string; brandMark: string; cta: Link }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const themeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, []);

  /* Light and dark switch. The choice is remembered; until then the page follows the system setting. */
  useEffect(() => {
    const btn = themeRef.current; if (!btn) return;
    const root = document.documentElement, mq = matchMedia("(prefers-color-scheme: dark)");
    const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : mq.matches);
    const label = () => { const t = isDark() ? "Switch to light mode" : "Switch to dark mode"; btn.setAttribute("aria-label", t); btn.title = t; };
    const click = () => {
      const next = isDark() ? "light" : "dark";
      if (!reduceMotion()) { root.classList.add("theming"); setTimeout(() => root.classList.remove("theming"), 450); }
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
      label();
      btn.classList.remove("spin"); void btn.offsetWidth; btn.classList.add("spin");
    };
    label();
    btn.addEventListener("click", click);
    mq.addEventListener("change", label);
    return () => { btn.removeEventListener("click", click); mq.removeEventListener("change", label); };
  }, []);

  return (
    <header className={"site-head" + (open ? " open" : "")}>
      <div className="wrap">
        <SmartLink className="brand" href="/" aria-label={`${siteName} home`}><span className="brand-mark">{brandMark}</span>{siteName}</SmartLink>
        <nav className="nav" id="site-nav" aria-label="Main">
          {items.map(item => item.children?.length ? (
            <div className="nav-group" key={item.id}>
              <SmartLink href={item.href || "#"} newTab={item.newTab} data-nav={secKey(item.href)} aria-current={isActive(item, pathname) ? "page" : undefined}>{item.label}</SmartLink>
              <div className="nav-sub">
                {item.children.map(c => <SmartLink key={c.id} href={c.href || "#"} newTab={c.newTab} onClick={() => setOpen(false)}>{c.label}</SmartLink>)}
              </div>
            </div>
          ) : (
            <SmartLink key={item.id} href={item.href || "#"} newTab={item.newTab} data-nav={secKey(item.href)}
              aria-current={isActive(item, pathname) ? "page" : undefined} onClick={() => setOpen(false)}>{item.label}</SmartLink>
          ))}
          <SmartLink className="nav-auth" href="/signin" onClick={() => setOpen(false)}>Sign in</SmartLink>
          <SmartLink className="nav-auth" href="/signup" onClick={() => setOpen(false)}>Sign up</SmartLink>
        </nav>
        <button className="theme-btn" type="button" aria-label="Switch theme" ref={themeRef}>
          <svg className="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
          <svg className="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></svg>
        </button>
        <button className="menu-btn" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(o => !o)}><span><i></i><i></i><i></i></span>Menu</button>
        <div className="head-auth">
          <SmartLink href="/signin">Sign in</SmartLink>
          <SmartLink className="btn btn-sm" href="/signup">Sign up</SmartLink>
        </div>
        {cta?.label ? <SmartLink className={`btn ${cta.style === "ink" ? "btn-ink" : cta.style === "plain" ? "" : "btn-mark"} btn-sm head-cta`} href={cta.href} newTab={cta.newTab}>{cta.label}</SmartLink> : null}
      </div>
    </header>
  );
}
