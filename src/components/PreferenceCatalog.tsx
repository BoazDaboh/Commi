"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { preferences as defaults } from "@/lib/preferences";
import { categoryForPreference } from "@/lib/preference-categories";
import type { Preference } from "@/lib/admin";

const initial = defaults.map((item) => ({ ...item, category: categoryForPreference(item.id), enabled: true }));
type Catalog = { all: Preference[]; enabled: Preference[]; status: "loading" | "ready" | "offline"; refresh: () => Promise<boolean> };
const CatalogContext = createContext<Catalog | null>(null);

export function PreferenceCatalogProvider({ children }: { children: ReactNode }) {
  const [all, setAll] = useState<Preference[]>(initial);
  const [status, setStatus] = useState<Catalog["status"]>("loading");
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_, reject) => { timeout = setTimeout(() => { controller.abort(); reject(new Error("Preference request timed out")); }, 10000); });
    try {
      const client = createClient();
      const result: Preference[] = [];
      for (let offset = 0; ; offset += 200) {
        const { data, error } = await Promise.race([client.from("preference_catalog").select("id,label,category,enabled").order("sort_order").order("id").range(offset, offset + 199).abortSignal(controller.signal), deadline]);
        if (error) throw error;
        result.push(...(data ?? []));
        if ((data ?? []).length < 200) break;
      }
      if (generation.current === current) { setAll(result); setStatus("ready"); }
      return true;
    } catch {
      if (generation.current === current) setStatus("offline");
      return false;
    } finally { clearTimeout(timeout!); }
  }, []);
  useEffect(() => {
    const generationRef = generation;
    void Promise.resolve().then(() => refresh());
    let client: ReturnType<typeof createClient>;
    try {
      client = createClient();
      const channel = client.channel("preference-catalog").on("postgres_changes", { event: "*", schema: "public", table: "preference_catalog" }, () => { void refresh(); }).subscribe();
      const onFocus = () => { void refresh(); };
      window.addEventListener("focus", onFocus);
      return () => { generationRef.current++; window.removeEventListener("focus", onFocus); void client.removeChannel(channel); };
    } catch { return () => { generationRef.current++; }; }
  }, [refresh]);
  const value = useMemo(() => ({ all, enabled: all.filter((item) => item.enabled), status, refresh }), [all, status, refresh]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
export function usePreferenceCatalog() {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("Preference catalogue provider missing");
  return value;
}
