"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { parseBookmarks, readBookmarks, type Bookmark } from "@/lib/bookmarks";

export function useSavedPlaces() {
  const [places, setPlaces] = useState<Bookmark[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    let version = 0;
    const timeout = window.setTimeout(() => { if (live) { setError("Could not load saved places. Check your connection and refresh."); setLoading(false); } }, 10000);
    let client: ReturnType<typeof createClient>;
    try { client = createClient(); } catch { window.clearTimeout(timeout); Promise.resolve().then(() => { if (live) { setError("Account service is unavailable."); setLoading(false); } }); return; }
    async function load(id: string | null) {
      const current = ++version;
      if (!id) { if (live) { setUserId(null); setPlaces([]); setError(""); setLoading(false); } return; }
      const rows: { data: unknown }[] = [];
      let failure: unknown = null;
      for (let offset = 0; ; offset += 200) {
        const result = await client.from("saved_places").select("data").eq("user_id", id).order("created_at", { ascending: false }).order("bookmark_key", { ascending: false }).range(offset, offset + 199);
        if (!live || version !== current) return;
        if (result.error) { failure = result.error; break; }
        rows.push(...(result.data ?? []));
        if ((result.data ?? []).length < 200) break;
      }
      if (!live || version !== current) return;
      setUserId(id); setLoading(false);
      if (failure) { setPlaces([]); setError("Could not load saved places."); return; }
      const stored = parseBookmarks(JSON.stringify(rows.map((row) => row.data)));
      const legacy = parseBookmarks(readBookmarks());
      if (legacy.length) {
        const existing = new Set(stored.map((item) => item.key));
        const additions = legacy.filter((item) => !existing.has(item.key));
        const { error: importError } = additions.length ? await client.from("saved_places").upsert(additions.map((item) => ({ user_id: id, bookmark_key: item.key, data: item })), { onConflict: "user_id,bookmark_key", ignoreDuplicates: true }) : { error: null };
        if (!live || version !== current) return;
        if (importError) { setPlaces(stored); setError("Could not import places saved in this browser."); return; }
        try { localStorage.removeItem("commi:community-bookmarks:lagos:v1"); } catch { /* Cloud copies are already saved. */ }
        setPlaces([...additions, ...stored]); setError(""); return;
      }
      setPlaces(stored); setError("");
    }
    function fail() { if (live) { setError("Could not load saved places. Check your connection and refresh."); setLoading(false); } }
    async function loadSafely(id: string | null) { try { await load(id); } catch { fail(); } finally { if (live) window.clearTimeout(timeout); } }
    void client.auth.getUser().then(({ data, error: failure }) => { if (failure && failure.name !== "AuthSessionMissingError") { fail(); return; } return loadSafely(data.user?.id ?? null); }).catch(fail);
    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => { window.setTimeout(() => { if (live) void loadSafely(session?.user.id ?? null); }, 0); });
    return () => { live = false; version++; window.clearTimeout(timeout); subscription.subscription.unsubscribe(); };
  }, []);
  const toggle = useCallback(async (place: Bookmark) => {
    if (!userId) return false;
    try {
      const client = createClient();
      const existing = places.some((item) => item.key === place.key);
      const { error: failure } = existing
        ? await client.from("saved_places").delete().eq("user_id", userId).eq("bookmark_key", place.key)
        : await client.from("saved_places").upsert({ user_id: userId, bookmark_key: place.key, data: place }, { onConflict: "user_id,bookmark_key" });
      if (failure) throw failure;
      setPlaces((current) => existing ? current.filter((item) => item.key !== place.key) : [place, ...current.filter((item) => item.key !== place.key)]);
      setError(""); return true;
    } catch { setError("Could not save this place."); return false; }
  }, [places, userId]);
  return { places, userId, loading, error, toggle };
}
