"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import styles from "@/app/map/[location]/map.module.css";

export default function ClientAccount({ position }: { position: "top" | "bottom" }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => {
    let client: ReturnType<typeof createClient>;
    try { client = createClient(); } catch { Promise.resolve().then(() => setReady(true)); return; }
    let active = true;
    void client.auth.getUser().then(({ data }) => { if (active) { setUser(data.user); setReady(true); } });
    const { data } = client.auth.onAuthStateChange((_event, session) => { if (active) { setUser(session?.user ?? null); setReady(true); } });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nameInput.trim();
    if (!name || saving) return;
    setSaving(true); setError("");
    try {
      const { data, error: failure } = await createClient().auth.updateUser({ data: { display_name: name, name } });
      if (failure) throw failure;
      if (!data.user) throw new Error("No account returned");
      setUser(data.user); setEditing(false);
    } catch { setError("Could not save your name. Try again."); }
    finally { setSaving(false); }
  }
  if (!ready) return null;
  if (position === "top") {
    if (!user) return <Link href="/login" className={styles.clientMenuLogin}>Login or join <span><ArrowUpRight /></span></Link>;
    const name = String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || "Account");
    return <div className={styles.clientMenuAccount}>
      <div className={styles.clientMenuUser}><span className={styles.clientMenuAvatar} aria-hidden="true">{name.charAt(0).toUpperCase()}</span><strong>{name}</strong><button type="button" className={styles.clientMenuEditName} onClick={() => { setNameInput(name === "Account" ? "" : name); setError(""); setEditing(true); }}>Edit</button></div>
      {editing && <form className={styles.clientMenuNameForm} onSubmit={(event) => void saveName(event)}><label htmlFor="menu-display-name">Name</label><input id="menu-display-name" value={nameInput} onChange={(event) => { setNameInput(event.target.value); setError(""); }} maxLength={100} autoComplete="name" required autoFocus /><div><button type="submit" disabled={saving || !nameInput.trim()}>{saving ? "Saving…" : "Save"}</button><button type="button" disabled={saving} onClick={() => { setEditing(false); setError(""); }}>Cancel</button></div>{error && <p role="alert">{error}</p>}</form>}
    </div>;
  }
  if (!user) return null;
  return <button type="button" className={styles.clientMenuLogout} onClick={() => { void createClient().auth.signOut().then(() => { router.push("/"); router.refresh(); }); }}>Log out <span><ArrowUpRight /></span></button>;
}
