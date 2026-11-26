"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { clearAttempts } from "@/lib/login-attempts";
import styles from "@/app/login/login.module.css";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    try { void createClient().auth.getUser().then(({ data }) => { if (active) { setEmail(data.user?.email ?? ""); setReady(Boolean(data.user)); if (!data.user) setMessage("This reset link is invalid or has expired."); } }); }
    catch { Promise.resolve().then(() => { if (active) setMessage("Account service is unavailable."); }); }
    return () => { active = false; };
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) { setMessage("Passwords do not match."); return; }
    setBusy(true); setMessage("");
    try {
      const client = createClient();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      clearAttempts(email);
      await client.auth.signOut();
      const admin = new URLSearchParams(window.location.search).get("audience") === "admin";
      router.replace(admin ? "/admin-login?reset=success" : "/login?reset=success"); router.refresh();
    } catch { setMessage("Could not update your password. Please try again."); }
    finally { setBusy(false); }
  }
  return <main className={styles.page}><Link href="/" className={styles.brand}>commi<span>.</span></Link><section className={styles.card}><h1>Reset password<span>.</span></h1>{ready && <form onSubmit={submit}><label>New password<span className={styles.passwordField}><input type={show ? "text" : "password"} minLength={6} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" className={styles.passwordToggle} onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>{show ? "Hide" : "Show"}</button></span></label><label>Confirm password<input type={show ? "text" : "password"} minLength={6} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required /></label>{message && <p role="status">{message}</p>}<button type="submit" className={styles.submit} disabled={busy}>{busy ? "Please wait…" : "Update password"}</button></form>}{!ready && message && <><p role="alert">{message}</p><Link href="/login">Back to login</Link></>}</section></main>;
}
