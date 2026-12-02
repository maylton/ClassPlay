"use client";

import "@/app/auth.css";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/AppIcon";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { PublicNav } from "@/components/frost/PublicNav";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

type AuthMode = "signin" | "signup";

export function AuthClient({ nextPath = "/dashboard", initialMode = "signin" }: { nextPath?: string; initialMode?: AuthMode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return setMessage("Supabase is not configured yet. Local mode remains available.");
    if (mode === "signup" && password.length < 8) return setMessage("Use a password with at least 8 characters.");
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: name.trim() || "Teacher" },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (error) throw error;

        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }

        setMessage("Account created. Check your email to confirm your address, then sign in to continue.");
        setMode("signin");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(nextPath);
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function magicLink() {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return setMessage("Supabase is not configured yet.");
    if (!email.trim()) return setMessage("Enter your email first.");
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` },
    });
    setBusy(false);
    setMessage(error ? error.message : "Magic link sent. Open your email to continue.");
  }

  const signup = mode === "signup";

  return (
    <main className="auth-screen frost-page fx-auth">
      <FrostBackdrop />
      <PublicNav />
      <section className="fx-auth-card glass" aria-labelledby="auth-title">
        <div className="fx-auth-switch" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={!signup} onClick={() => { setMode("signin"); setMessage(""); }}>Sign in</button>
          <button type="button" role="tab" aria-selected={signup} onClick={() => { setMode("signup"); setMessage(""); }}>Create account</button>
        </div>
        <p className="fx-kicker">Teacher account</p>
        <h1 id="auth-title">{signup ? "Create your teacher account." : "Welcome back."}</h1>
        <p className="fx-auth-lede">{signup
          ? "Build activities, keep them in the cloud and host live classroom games."
          : "Sign in to create, edit and sync your activities across devices."}</p>
        <form onSubmit={submit} className="fx-form">
          {signup && <label className="fx-field"><span>Your name</span><input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Teacher Maylton" /></label>}
          <label className="fx-field"><span>Email</span><input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teacher@example.com" /></label>
          <label className="fx-field"><span>Password</span><input type="password" required autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 8 : 6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup ? "At least 8 characters" : "••••••••"} /></label>
          <button disabled={busy} className="fx-btn fx-btn-primary">{busy ? "Working…" : signup ? "Create account" : "Sign in"} {!busy && <AppIcon name="arrow-right" />}</button>
          <div className="fx-or"><span>or</span></div>
          <button type="button" disabled={busy} className="fx-btn fx-btn-glass" onClick={magicLink}><AppIcon name="envelope" /> Email me a sign-in link</button>
        </form>
        {message && <div className="fx-notice" role="status">{message}</div>}
        <p className="fx-auth-foot">Are you a student? <Link href="/student">Go to the student area</Link></p>
        {!isSupabaseConfigured && <Link href="/dashboard" className="fx-auth-foot">Continue with local mode</Link>}
      </section>
    </main>
  );
}
