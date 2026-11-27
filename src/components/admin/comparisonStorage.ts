"use client";

import { useSyncExternalStore } from "react";
import { syncUserData } from "@/components/UserDataSync";

export type ComparisonSettings = { ids: [string, string]; preferences: string[]; includeDrafts: boolean };
export type ComparisonEntry = ComparisonSettings & { key: string; names: [string, string]; savedAt: string };
type ComparisonData = { current: ComparisonSettings; history: ComparisonEntry[] };
const key = "commi-map-comparison-lagos-v1";
const eventName = "commi-comparison-changed";
const fallback = JSON.stringify({ current: { ids: ["", ""], preferences: ["power", "roads"], includeDrafts: true }, history: [] });
function snapshot() { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === key) callback(); };
  window.addEventListener("storage", onStorage); window.addEventListener(eventName, callback);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(eventName, callback); };
}
function parse(raw: string): ComparisonData {
  const base: ComparisonData = JSON.parse(fallback);
  try {
    const value = JSON.parse(raw);
    const current = value.current;
    if (Array.isArray(current?.ids) && current.ids.length === 2 && current.ids.every((id: unknown) => typeof id === "string") && Array.isArray(current.preferences) && current.preferences.every((id: unknown) => typeof id === "string") && typeof current.includeDrafts === "boolean") base.current = current;
    if (Array.isArray(value.history)) base.history = value.history.filter((entry: ComparisonEntry) => entry && typeof entry.key === "string" && Array.isArray(entry.ids) && entry.ids.length === 2 && entry.ids.every((id) => typeof id === "string") && Array.isArray(entry.names) && entry.names.length === 2 && entry.names.every((name) => typeof name === "string") && Array.isArray(entry.preferences) && entry.preferences.every((id) => typeof id === "string") && typeof entry.includeDrafts === "boolean" && typeof entry.savedAt === "string").slice(0, 20);
  } catch { /* Ignore invalid browser data. */ }
  return base;
}
function write(value: ComparisonData) {
  try { localStorage.setItem(key, JSON.stringify(value)); syncUserData(key, value); window.dispatchEvent(new Event(eventName)); return true; } catch { return false; }
}
export function useComparisonStorage() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => fallback);
  const data = parse(raw);
  function update(current: ComparisonSettings, names?: [string, string]) {
    const latest = parse(snapshot());
    let history = latest.history;
    if (names && current.ids[0] && current.ids[1] && current.preferences.length) {
      const entryKey = JSON.stringify([current.ids, [...current.preferences].sort(), current.includeDrafts]);
      const entry: ComparisonEntry = { ...current, ids: [...current.ids], preferences: [...current.preferences], key: entryKey, names, savedAt: new Date().toISOString() };
      history = [entry, ...history.filter((item) => item.key !== entryKey)].slice(0, 20);
    }
    return write({ current, history });
  }
  function restore(entry: ComparisonEntry) { return write({ ...parse(snapshot()), current: { ids: entry.ids, preferences: entry.preferences, includeDrafts: entry.includeDrafts } }); }
  function remove(entryKey: string) { const latest = parse(snapshot()); return write({ ...latest, history: latest.history.filter((item) => item.key !== entryKey) }); }
  return { ...data, update, restore, remove };
}
