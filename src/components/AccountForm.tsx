"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeReturnPath } from "@/lib/return-path";
import { attemptLimit, clearAttempts, readAttempts, recordFailure } from "@/lib/login-attempts";
import styles from "@/app/login/login.module.css";

export default function AccountForm({ admin = false }: { admin?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [joining, setJoining] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [state, setState] = useState("");
  const [message, setMessage] = useState(params.get("error") === "admin-access" ? "This account does not have admin access." : params.get("error") === "confirmation" ? "Sign-in could not be completed. Try again." : params.get("reset") === "success" ? "Password updated. Log in with your new password." : "");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [attempts, setAttempts] = useState({ count: 0, lockedUntil: 0 });
  const [resetSent, setResetSent] = useState(false);
  const next = admin ? "/admin" : safeReturnPath(params.get("next"));
  useEffect(() => {
    if (!attempts.lockedUntil) return;
    const timer = window.setTimeout(() => setAttempts(readAttempts(email)), Math.max(0, attempts.lockedUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [attempts.lockedUntil, email]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!joining && readAttempts(email).lockedUntil > Date.now()) { setMessage("Too many attempts. Try again in 15 minutes or reset your password."); return; }
    setBusy(true); setMessage("");
    try {
      const client = createClient();
      if (joining) {
        const callback = new URL("/auth/callback", window.location.origin); callback.searchParams.set("next", next);
        const { data, error } = await client.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim(), state_of_residence: state.trim() }, emailRedirectTo: callback.toString() } });
        if (error) throw error;
        if (!data.session) { setMessage("Check your email to confirm your account."); return; }
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          if (error.code === "invalid_credentials") {
            const updated = recordFailure(email, attempts.count); setAttempts(updated);
            setMessage(updated.count >= attemptLimit ? "Too many attempts. Try again in 15 minutes or reset your password." : "Incorrect email or password.");
            return;
          }
          throw error;
        }
        clearAttempts(email); setAttempts({ count: 0, lockedUntil: 0 });
      }
      router.replace(next); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign in. Try again."); }
    finally { setBusy(false); }
  }
  async function resetPassword() {
    if (!email.trim()) { setMessage("Enter your email address first."); return; }
    setBusy(true); setMessage("");
    try {
      const callback = new URL("/auth/callback", window.location.origin); callback.searchParams.set("next", admin ? "/reset-password?audience=admin" : "/reset-password");
      const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: callback.toString() });
      if (error) throw error;
      setResetSent(true); setMessage("If an account exists for this email, a reset link has been sent.");
    } catch { setMessage("Could not send the reset link. Please try again."); }
    finally { setBusy(false); }
  }
  async function googleLogin() {
    setBusy(true); setMessage("");
    try {
      const callback = new URL("/auth/callback", window.location.origin); callback.searchParams.set("next", next);
      const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback.toString() } });
      if (error) throw error;
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start Google sign-in."); setBusy(false); }
  }
  return <main className={styles.page}><Link href="/" className={styles.brand}>commi<span>.</span></Link><section className={styles.card}><h1>{admin ? "Admin login or join" : "Login or join"}<span>.</span></h1><div className={styles.tabs} role="tablist" aria-label="Account access"><button role="tab" type="button" aria-selected={!joining} onClick={() => { setJoining(false); setMessage(""); }}>Log in</button><button role="tab" type="button" aria-selected={joining} onClick={() => { setJoining(true); setMessage(""); }}>Join</button></div><form onSubmit={submit}>
    {joining && <><label>Name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={100} required /></label><label>State of residence<input value={state} onChange={(event) => setState(event.target.value)} maxLength={80} required /></label></>}
    <label>Email<input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setAttempts(readAttempts(event.target.value)); setResetSent(false); }} autoComplete="email" required /></label><label>Password<span className={styles.passwordField}><input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={joining ? "new-password" : "current-password"} minLength={6} required /><button type="button" className={styles.passwordToggle} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></span></label>
    {!joining && attempts.count > 0 && <button type="button" className={styles.forgot} disabled={busy || resetSent} onClick={resetPassword}>Forgot password?</button>}
    {message && <p role="status">{message}</p>}<button type="submit" className={styles.submit} disabled={busy || (!joining && attempts.lockedUntil > 0)}>{busy ? "Please wait…" : joining ? "Create account" : "Log in"}</button></form><div className={styles.or}><span>or</span></div><button type="button" className={styles.google} disabled={busy} onClick={googleLogin}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.9-.4-4.3H24v8.2h11c-.5 2.6-2 4.9-4.2 6.3V40h6.6c3.9-3.6 6.2-8.9 6.2-15.5z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.4-4.9l-6.6-5.1c-1.8 1.2-4.2 1.9-6.8 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3C9.2 39.6 16.3 44 24 44z"/><path fill="#FBBC05" d="M12.6 27.5a12.2 12.2 0 0 1 0-7.1v-5.3H5.8a20 20 0 0 0 0 17.7l6.8-5.3z"/><path fill="#EA4335" d="M24 12.1c2.9 0 5.5 1 7.6 3l5.8-5.8A19.4 19.4 0 0 0 24 4C16.3 4 9.2 8.4 5.8 15.1l6.8 5.3c1.6-4.8 6.1-8.3 11.4-8.3z"/></svg> Continue with Google</button><p className={styles.legalLinks}><Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of use</Link></p></section></main>;
}
