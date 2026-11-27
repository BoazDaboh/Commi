"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import styles from "@/app/map/[location]/map.module.css";

export default function ClientAccount({ position }: { position: "top" | "bottom" }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let client: ReturnType<typeof createClient>;
    try { client = createClient(); } catch { Promise.resolve().then(() => setReady(true)); return; }
    let active = true;
    void client.auth.getUser().then(({ data }) => { if (active) { setUser(data.user); setReady(true); } });
    const { data } = client.auth.onAuthStateChange((_event, session) => { if (active) { setUser(session?.user ?? null); setReady(true); } });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  if (!ready) return null;
  if (position === "top") {
    if (!user) return <Link href="/login" className={styles.clientMenuLogin}>Login or join <span><ArrowUpRight /></span></Link>;
    const name = user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Account";
    return <div className={styles.clientMenuUser}><span className={styles.clientMenuAvatar} aria-hidden="true">{String(name).charAt(0).toUpperCase()}</span><strong>{String(name)}</strong></div>;
  }
  if (!user) return null;
  return <button type="button" className={styles.clientMenuLogout} onClick={() => { void createClient().auth.signOut().then(() => { router.push("/"); router.refresh(); }); }}>Log out <span><ArrowUpRight /></span></button>;
}
