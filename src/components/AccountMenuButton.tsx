"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountMenuButton({ className }: { className: string }) {
  const [signedIn, setSignedIn] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let client: ReturnType<typeof createClient>;
    try { client = createClient(); } catch { return; }
    let mounted = true;
    void client.auth.getUser().then(({ data }) => { if (mounted) setSignedIn(Boolean(data.user)); });
    const { data } = client.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session?.user)));
    return () => { mounted = false; data.subscription.unsubscribe(); };
  }, []);
  if (!signedIn) return <Link href="/login" className={className}>Login or join <span><ArrowUpRight /></span></Link>;
  return <button type="button" className={className} onClick={() => { void createClient().auth.signOut().then(() => { router.push("/"); router.refresh(); }); }}>Log out <span><ArrowUpRight /></span></button>;
}
