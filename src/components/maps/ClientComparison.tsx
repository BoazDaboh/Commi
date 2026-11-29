"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Community } from "@/lib/admin";
import { preferenceAggregate, scoreLabel } from "@/lib/map-scoring";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import { syncUserData } from "@/components/UserDataSync";
import styles from "@/app/map/[location]/map.module.css";
import adminStyles from "@/components/admin/admin.module.css";
import AdminIcon from "@/components/admin/AdminIcon";
import IncrementalList from "@/components/IncrementalList";

type Entry = { key: string; ids: [string, string]; names: [string, string]; preferences: string[]; date: string };
type Saved = { ids: [string, string]; history: Entry[] };
const eventName = "commi-client-comparisons";
const fallback = JSON.stringify({ ids: ["", ""], history: [] });
function read(storageKey: string) { try { return localStorage.getItem(storageKey) ?? fallback; } catch { return fallback; } }
function subscribe(storageKey: string, callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === storageKey) callback(); };
  window.addEventListener("storage", onStorage); window.addEventListener(eventName, callback);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(eventName, callback); };
}
function parse(raw: string): Saved {
  const result: Saved = { ids: ["", ""], history: [] };
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data.ids) && data.ids.length === 2 && data.ids.every((v: unknown) => typeof v === "string")) result.ids = data.ids;
    if (Array.isArray(data.history)) result.history = data.history.filter((entry: Entry) => entry && typeof entry.key === "string" && Array.isArray(entry.ids) && entry.ids.length === 2 && entry.ids.every((v) => typeof v === "string") && Array.isArray(entry.names) && entry.names.length === 2 && entry.names.every((v) => typeof v === "string") && Array.isArray(entry.preferences) && entry.preferences.every((v) => typeof v === "string") && typeof entry.date === "string").slice(0, 20);
  } catch { /* Invalid browser storage is ignored. */ }
  return result;
}
function write(storageKey: string, data: Saved) { try { localStorage.setItem(storageKey, JSON.stringify(data)); syncUserData(storageKey, data); window.dispatchEvent(new Event(eventName)); return true; } catch { return false; } }
function record(storageKey: string, ids: [string, string], selected: string[], communities: Community[]) {
  const first = communities.find((item) => item.id === ids[0]);
  const second = communities.find((item) => item.id === ids[1]);
  if (!first || !second || !selected.length) return;
  const key = JSON.stringify([ids, [...selected].sort()]);
  const data = parse(read(storageKey));
  if (data.history[0]?.key === key) return;
  const entry: Entry = { key, ids: [...ids], names: [`${first.name} · ${first.area}`, `${second.name} · ${second.area}`], preferences: [...selected], date: new Date().toISOString() };
  write(storageKey, { ...data, history: [entry, ...data.history.filter((item) => item.key !== key)].slice(0, 20) });
}

export default function ClientComparison({ state, communities, selected, onPreferencesChange, compact = false }: { state: string; communities: Community[]; selected: string[]; onPreferencesChange: (ids: string[]) => void; compact?: boolean }) {
  const { all: preferences } = usePreferenceCatalog();
  const storageKey = `commi:client-comparisons:${state}:v1`;
  const subscribeState = useCallback((callback: () => void) => subscribe(storageKey, callback), [storageKey]);
  const readState = useCallback(() => read(storageKey), [storageKey]);
  const raw = useSyncExternalStore(subscribeState, readState, () => fallback);
  const data = parse(raw);
  const [notice, setNotice] = useState("");
  const [openPicker, setOpenPicker] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const resultRef = useRef<HTMLElement>(null);
  const selectedKey = JSON.stringify(selected);
  const firstId = data.ids[0];
  const secondId = data.ids[1];
  useEffect(() => {
    record(storageKey, [firstId, secondId], JSON.parse(selectedKey), communities);
  }, [storageKey, firstId, secondId, selectedKey, communities]);
  const results = data.ids.map((id) => communities.find((item) => item.id === id));
  function choose(index: number, value: string) {
    const ids: [string, string] = index === 0 ? [value, data.ids[1]] : [data.ids[0], value];
    if (!write(storageKey, { ...data, ids })) setNotice("Could not save your comparison in this browser.");
  }
  const s = adminStyles;
  const options = communities.filter((community) => `${community.name} ${community.area} ${(community.aliases ?? []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className={`${styles.clientCompareAdmin} ${s.comparisonSurface}`}>
    <section ref={resultRef} tabIndex={-1} className={s.compareSection} aria-labelledby="client-compare-title">
      <div className={s.mapSectionHeading}><div><h2 id="client-compare-title" className={compact ? styles.srOnly : undefined}>Compare communities</h2></div><div className={s.compareActions}>
        {results.every(Boolean) && <button type="button" className={s.compareReset} onClick={() => { setOpenPicker(null); if (!write(storageKey, { ...data, ids: ["", ""] })) setNotice("Could not reset your comparison."); }}>Reset</button>}
        <details className={s.compareInfo}><summary title="How comparison works"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".85" fill="currentColor" stroke="none" /></svg><span>How it works</span></summary><div><strong>How comparison works</strong><p>The aggregate is the equal-weight average of the selected preferences with scores. Unknown scores are excluded; check the coverage count.</p><p>Ratings: Very poor = 0, Poor = 25, Fair = 50, Good = 75, Excellent = 100. Other scores use the nearest rating label.</p><p>Sign in to sync comparisons across devices.</p></div></details>
      </div></div>
      <div className={s.compareSelectors}>{data.ids.map((id, index) => {
        const community = communities.find((item) => item.id === id);
        const isOpen = openPicker === index;
        return <div className={s.comparePickerControl} key={index} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenPicker(null); }} onKeyDown={(event) => { if (event.key === "Escape") { setOpenPicker(null); event.currentTarget.querySelector<HTMLButtonElement>("button")?.focus(); } }}>
          <span className={s.comparePickerLabel}>{index === 0 ? "First community" : "Second community"}</span><button type="button" className={s.comparePickerButton} aria-expanded={isOpen} aria-controls={`client-compare-options-${index}`} onClick={() => { setQuery(""); setOpenPicker(isOpen ? null : index); }}><span>{community ? `${community.name} · ${community.area}` : "Select a community"}</span><AdminIcon name="chevron" size={16} /></button>
          {isOpen && <div className={s.compareDropdown} id={`client-compare-options-${index}`}><label className={s.compareDropdownSearch}><AdminIcon name="search" size={16} /><input type="search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search communities" aria-label={index === 0 ? "Search first community" : "Search second community"} /></label><div className={s.compareDropdownList} aria-label="Community choices"><IncrementalList key={`${index}:${query}`} items={[...options].sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name))}>{(visible) => Array.from(new Set(visible.map((item) => item.area))).map((area) => <section key={area} aria-label={`${area} local government`}><h3 className={s.compareDropdownGroup}>{area}</h3>{visible.filter((item) => item.area === area).map((item) => <button type="button" key={item.id} disabled={item.id === data.ids[1 - index]} className={s.compareDropdownOption} onClick={() => { choose(index, item.id); setOpenPicker(null); }}><span>{item.name}</span></button>)}</section>)}</IncrementalList>{!options.length && <p className={s.compareDropdownEmpty}>No communities found.</p>}</div></div>}
        </div>;
      })}</div>
      {notice && <p role="alert" className={s.compareEmpty}>{notice}</p>}
      {results.every(Boolean) && (selected.length ? <div className={s.compareResults}>{results.map((item) => { const community = item!; const result = preferenceAggregate(community, selected); return <article key={community.id} className={s.compareResult}>{community.dataKind === "demo" && <span className={s.compareDemo}>Simulated data</span>}<div className={s.compareAggregate}>{result.score == null ? "Unknown" : <>{result.score}<span> / 100</span></>}</div><p className={s.compareCoverage}>{result.count} of {result.total} selected preferences scored</p><details className={s.compareDetails}><summary>Show more details</summary><div>{selected.map((id) => { const score = community.scores[id]; return <div key={id}><span>{preferences.find((item) => item.id === id)?.label ?? id}</span><strong>{scoreLabel(score)}{score != null && Number.isFinite(score) ? ` (${score}/100)` : ""}</strong></div>; })}</div></details></article>; })}</div> : <p className={s.compareEmpty}>Select preferences above to compare their scores.</p>)}
      {results.every(Boolean) && selected.length > 0 && <p className={s.compareMethod}>Equal-weight average of available scores; unknown preferences are excluded.</p>}
    </section>
    {data.history.length > 0 && <section className={s.comparisonHistory} aria-labelledby="client-history-title"><div className={s.mapSectionHeading}><div><h2 id="client-history-title">Comparison history</h2></div></div><div className={s.comparisonHistoryList}>{data.history.map((entry) => { const available = entry.ids.every((id) => communities.some((item) => item.id === id)); return <div className={s.comparisonHistoryRow} key={entry.key}><button type="button" className={s.comparisonHistoryOpen} disabled={!available} onClick={() => { if (!write(storageKey, { ...data, ids: entry.ids })) { setNotice("Could not restore your comparison."); return; } setOpenPicker(null); onPreferencesChange(entry.preferences); resultRef.current?.focus({ preventScroll: true }); resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><strong>{entry.names[0]} <span> / </span> {entry.names[1]}</strong><small>{entry.preferences.length} {entry.preferences.length === 1 ? "preference" : "preferences"} · {new Date(entry.date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{!available ? " · Community unavailable" : ""}</small></button><button type="button" className={s.comparisonHistoryClear} aria-label={`Clear comparison ${entry.names[0]} and ${entry.names[1]}`} onClick={() => { if (!write(storageKey, { ...data, history: data.history.filter((item) => item.key !== entry.key) })) setNotice("Could not remove this comparison."); }}>Clear</button></div>; })}</div><p className={s.compareMethod}>Reopened comparisons use current scores.</p></section>}
  </div>;
}
