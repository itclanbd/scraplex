"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

export function LoginForm({ next, siteName, brandMark, initialError = "" }: { next: string; siteName: string; brandMark: string; initialError?: string }) {
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(initialError), [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "reset">("login"), [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    const auth = browserClient().auth;
    if (mode === "reset") {
      const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/auth/callback?next=/admin/profile` });
      setBusy(false);
      if (error) setError(error.message); else setSent(true);
      return;
    }
    const { error } = await auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      setError(error.message === "Invalid login credentials" ? "That email and password don't match. Try again."
        : /banned/i.test(error.message) ? "This account is disabled. Ask an administrator to turn it back on."
        : error.message);
      return;
    }
    // Full navigation so the server sees the new session cookie.
    window.location.assign(next.startsWith("/admin") ? next : "/admin");
  }

  return (
    <div className="lg-wrap">
      <form className="lg-card" onSubmit={submit}>
        <div className="a-brand lg-brand"><span className="a-mark">{brandMark || siteName.slice(0, 2)}</span><span>{siteName}<small>CMS</small></span></div>
        <h1>{mode === "login" ? "Sign in" : "Reset your password"}</h1>
        {sent ? <p className="a-ok">If that address has an account, a reset link is on its way. It signs you in and opens your profile, where you can set a new password.</p> : (
          <>
            <label className="f-row"><span className="f-label">Email</span><input className="f-in" type="email" required autoFocus autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {mode === "login" ? <label className="f-row"><span className="f-label">Password</span><input className="f-in" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label> : null}
            {error ? <p className="a-error" role="alert">{error}</p> : null}
            <button className="a-btn primary lg-btn" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Send reset link"}</button>
          </>
        )}
        <button type="button" className="a-linkbtn" onClick={() => { setMode(mode === "login" ? "reset" : "login"); setError(""); setSent(false); }}>
          {mode === "login" ? "Forgot your password?" : "Back to sign in"}
        </button>
        <a className="a-linkbtn" href="/">← Back to the site</a>
      </form>
    </div>
  );
}
