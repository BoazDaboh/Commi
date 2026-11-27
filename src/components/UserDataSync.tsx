"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";

const ownerKey = "commi:user-data-owner";
const backupPrefix = "commi:user-data-backup:";
const pendingPrefix = (user: string) => `commi:user-data-pending:${user}:`;
const pendingKey = (user: string, key: string) => pendingPrefix(user) + encodeURIComponent(key);
const fixedKeys = ["commi:client-comparisons:lagos:v1", "commi-map-comparison-lagos-v1"];
const isManaged = (key: string) => fixedKeys.includes(key) || key.startsWith("commi:client-comparisons:") || key.startsWith("commi:preferences:") || key.startsWith("commi:research-draft:");
let activeUser: string | null = null;
const pending = new Map<string, Promise<void>>();
function notifyLocal() {
  window.dispatchEvent(new Event("commi-preferences-changed"));
  window.dispatchEvent(new Event("commi-client-comparisons"));
  window.dispatchEvent(new Event("commi-comparison-changed"));
  window.dispatchEvent(new Event("commi-user-data-loaded"));
}
function managedKeys() { return Object.keys(localStorage).filter(isManaged); }
function preserve(owner: string) {
  const values: Record<string, string> = {};
  for (const key of managedKeys()) { const value = localStorage.getItem(key); if (value !== null) values[key] = value; }
  localStorage.setItem(backupPrefix + owner, JSON.stringify(values));
}
function clearManaged() { for (const key of managedKeys()) localStorage.removeItem(key); }
function backup(owner: string): Record<string, string> {
  try { const result = JSON.parse(localStorage.getItem(backupPrefix + owner) ?? "{}"); return result && typeof result === "object" ? result : {}; } catch { return {}; }
}
export function stageUserData(key: string, value: unknown | null) {
  if (!activeUser || !isManaged(key)) return;
  try { localStorage.setItem(pendingKey(activeUser, key), JSON.stringify({ value })); } catch { window.dispatchEvent(new Event("commi-user-data-sync-error")); }
}
export function syncUserData(key: string, value: unknown | null) {
  const user = activeUser;
  if (!user || !isManaged(key)) return;
  const marker = pendingKey(user, key);
  const serialized = JSON.stringify({ value });
  try { localStorage.setItem(marker, serialized); } catch { window.dispatchEvent(new Event("commi-user-data-sync-error")); }
  const before = pending.get(key) ?? Promise.resolve();
  const next = before.catch(() => {}).then(async () => {
    if (activeUser !== user) return;
    const client = createClient();
    const result = value === null
      ? await client.from("user_app_data").delete().eq("user_id", user).eq("key", key)
      : await client.from("user_app_data").upsert({ user_id: user, key, data: value, updated_at: new Date().toISOString() }, { onConflict: "user_id,key" });
    if (result.error) throw result.error;
    try { if (localStorage.getItem(marker) === serialized) localStorage.removeItem(marker); } catch { /* Keep the local retry marker. */ }
  });
  pending.set(key, next);
  void next.catch(() => window.dispatchEvent(new Event("commi-user-data-sync-error")));
}
const UserContext = createContext({ ready: false });
export function useUserData() { return useContext(UserContext); }

export function UserDataSync({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let generation = 0;
    let current: string | null | undefined;
    const timeoutHandler = () => { if (!disposed) { setFailed(true); setReady(true); } };
    let startupTimeout = window.setTimeout(timeoutHandler, 10000);
    let client: ReturnType<typeof createClient>;
    try { client = createClient(); } catch { window.clearTimeout(startupTimeout); void Promise.resolve().then(() => { if (!disposed) { setFailed(true); setReady(true); } }); return; }
    const onError = () => setFailed(true);
    window.addEventListener("commi-user-data-sync-error", onError);
    async function hydrate(user: string | null) {
      if (current === user) return;
      current = user;
      const version = ++generation;
      activeUser = null;
      setReady(false);
      window.clearTimeout(startupTimeout);
      startupTimeout = window.setTimeout(timeoutHandler, 10000);
      try {
        const owner = localStorage.getItem(ownerKey);
        if (!user) {
          if (owner) { preserve(owner); clearManaged(); localStorage.removeItem(ownerKey); notifyLocal(); }
          if (!disposed && version === generation) { window.clearTimeout(startupTimeout); setReady(true); }
          return;
        }
        if (owner && owner !== user) { preserve(owner); clearManaged(); }
        localStorage.setItem(ownerKey, user);
        activeUser = user;
        const rows: { key: string; data: unknown }[] = [];
        for (let offset = 0; ; offset += 200) {
          const { data, error } = await client.from("user_app_data").select("key,data").eq("user_id", user).order("key").range(offset, offset + 199);
          if (error) throw error;
          rows.push(...(data ?? [])); if ((data ?? []).length < 200) break;
        }
        if (disposed || version !== generation) return;
        const saved = backup(user);
        const guestDrafts = new Set(!owner ? managedKeys().filter((key) => key.startsWith("commi:research-draft:")) : []);
        const remoteKeys = new Set(rows.map((row) => row.key));
        for (const row of rows) if (isManaged(row.key) && !guestDrafts.has(row.key) && !localStorage.getItem(pendingKey(user, row.key))) localStorage.setItem(row.key, JSON.stringify(row.data));
        for (const [key, value] of Object.entries(saved)) if (isManaged(key) && !remoteKeys.has(key) && !localStorage.getItem(key)) localStorage.setItem(key, value);
        localStorage.setItem(ownerKey, user);
        activeUser = user; notifyLocal();
        for (const key of managedKeys()) {
          const marker = localStorage.getItem(pendingKey(user, key));
          if (remoteKeys.has(key) && !marker && !guestDrafts.has(key)) continue;
          try { syncUserData(key, marker ? JSON.parse(marker).value : JSON.parse(localStorage.getItem(key) ?? "null")); } catch { /* Preserve invalid data locally. */ }
        }
        for (const marker of Object.keys(localStorage).filter((key) => key.startsWith(pendingPrefix(user)))) {
          try { const key = decodeURIComponent(marker.slice(pendingPrefix(user).length)); if (!localStorage.getItem(key)) syncUserData(key, JSON.parse(localStorage.getItem(marker) ?? "{}").value); } catch { /* Preserve invalid retry markers. */ }
        }
        window.clearTimeout(startupTimeout); setFailed(false); setReady(true);
      } catch { if (!disposed && version === generation) { setFailed(true); setReady(true); } }
    }
    void client.auth.getUser().then(({ data, error }) => {
      if (error && error.name !== "AuthSessionMissingError") { if (!disposed) { setFailed(true); setReady(true); } return; }
      return hydrate(data.user?.id ?? null);
    }).catch(() => { if (!disposed) { setFailed(true); setReady(true); } });
    const { data } = client.auth.onAuthStateChange((_event, session) => { window.setTimeout(() => { if (!disposed) void hydrate(session?.user.id ?? null); }, 0); });
    return () => { disposed = true; generation++; activeUser = null; window.clearTimeout(startupTimeout); window.removeEventListener("commi-user-data-sync-error", onError); data.subscription.unsubscribe(); };
  }, []);
  return <UserContext.Provider value={{ ready }}>{failed && <div role="alert" style={{ background: "#fff0ea", color: "#963f25", padding: "10px 20px", textAlign: "center", fontSize: 10 }}>Account data could not sync. Changes remain on this device.</div>}{children}</UserContext.Provider>;
}
