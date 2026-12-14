"use client";
import { useState } from "react";
import NextLink from "next/link";
import { browserClient } from "@/lib/supabase/browser";
import { fmtCredits } from "@/lib/billing/types";

type Mode = "signin" | "signup" | "reset";

export function SignForm({ initial, next, siteName, brandMark, signupCredits = 0 }: { initial: "signin" | "signup"; next: string; siteName: string; brandMark: string; signupCredits?: number }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState("");
  const to = next.startsWith("/account") ? next : "/account";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    const auth = browserClient().auth;
    const callback = (path: string) => `${location.origin}/auth/callback?next=${encodeURIComponent(path)}`;
    if (mode === "reset") {
      const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: callback("/account/settings") });
      setBusy(false);
      if (error) setError(error.message); else setSent("If that address has an account, a reset link is on its way.");
      return;
    }
    if (mode === "signup") {
      const { data, error } = await auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: callback("/account") } });
      if (error) { setBusy(false); setError(/signups? (are )?(not allowed|disabled)/i.test(error.message) ? "Sign-ups are closed at the moment." : error.message); return; }
      if (!data.session) { setBusy(false); setSent("Check your email and open the link we sent to finish signing up."); return; }
    } else {
      const { error } = await auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setBusy(false);
        setError(error.message === "Invalid login credentials" ? "That email and password don't match. Try again."
          : /banned/i.test(error.message) ? "This account is suspended." : error.message);
        return;
      }
    }
    // Full navigation so the server sees the new session cookie.
    window.location.assign(to);
  }
  const go = (m: Mode) => { setMode(m); setError(""); setSent(""); };

  return (
    <div className="lg-wrap">
      <form className="lg-card" onSubmit={submit}>
        <div className="a-brand lg-brand"><span className="a-mark">{brandMark || siteName.slice(0, 2)}</span><span>{siteName}<small>My account</small></span></div>
        <h1>{mode === "signin" ? "Sign in" : mode === "signup" ? "Create an account" : "Reset your password"}</h1>
        {mode === "signup" && signupCredits > 0 && !sent ? (
          <p className="a-ok" style={{ margin: 0 }}>Includes {fmtCredits(signupCredits)} free credit{signupCredits === 1 ? "" : "s"} upon registration.</p>
        ) : null}
        {sent ? <p className="a-ok">{sent}</p> : (
          <>
            {mode === "signup" ? <label className="f-row"><span className="f-label">Name</span><input className="f-in" required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label> : null}
            <label className="f-row"><span className="f-label">Email</span><input className="f-in" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {mode !== "reset" ? <label className="f-row"><span className="f-label">Password</span><input className="f-in" type="password" required minLength={mode === "signup" ? 10 : undefined} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} />{mode === "signup" ? <small className="f-help">At least 10 characters.</small> : null}</label> : null}
            {error ? <p className="a-error" role="alert">{error}</p> : null}
            <button className="a-btn primary lg-btn" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</button>
          </>
        )}
        {mode === "signin" ? <><button type="button" className="a-linkbtn" onClick={() => go("signup")}>New here? Create an account</button><button type="button" className="a-linkbtn" onClick={() => go("reset")}>Forgot your password?</button></>
          : <button type="button" className="a-linkbtn" onClick={() => go("signin")}>Back to sign in</button>}
        <NextLink className="a-linkbtn" href="/">← Back to the site</NextLink>
      </form>
    </div>
  );
}
