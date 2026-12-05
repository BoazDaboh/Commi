"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MapExplorer from "./MapExplorer";
import MapSearch from "./MapSearch";
import PreferencePicker from "./PreferencePicker";
import useMapPreviewCommunities from "./useMapPreviewCommunities";
import ClientComparison from "./ClientComparison";
import CompareSheet from "./CompareSheet";
import { locations, type MapLocation } from "@/lib/locations";
import type { Community } from "@/lib/admin";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import { useUserData } from "@/components/UserDataSync";
import {
  parsePreferences,
  readPreferences,
  savePreferences,
  serverPreferences,
  subscribePreferences,
} from "@/lib/preference-storage";
import styles from "@/app/map/[location]/map.module.css";
import { bookmarkId } from "@/lib/bookmarks";
import { useSavedPlaces } from "@/lib/useSavedPlaces";
import ClientNav from "./ClientNav";
import { preferenceAggregate } from "@/lib/map-scoring";
import { warmBasemap } from "@/lib/basemap-warmup";

export default function MapExperience({ location }: { location: MapLocation }) {
  const { enabled: preferences, status: catalogStatus, refresh: refreshCatalog } = usePreferenceCatalog();
  const { ready: userDataReady } = useUserData();
  const { communities: allCommunities, error: communitiesError, loading: communitiesLoading } = useMapPreviewCommunities(location.name.replace(" State", ""));
  const communities = useMemo(() => allCommunities.filter((community) => (community.state ?? "Lagos").toLowerCase() === location.slug), [allCommunities, location.slug]);
  const router = useRouter();
  const savedPlaces = useSavedPlaces();
  const bookmarks = savedPlaces.places;
  const [bookmarkNotice, setBookmarkNotice] = useState("");
  const [compareOpen, setCompareOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pendingState, setPendingState] = useState<string | null>(null);
  const stateDialog = useRef<HTMLDialogElement>(null);
  const stored = useSyncExternalStore(
    subscribePreferences,
    () => readPreferences(location.slug),
    serverPreferences,
  );
  const saved = useMemo(() => parsePreferences(stored), [stored]);
  const [editing, setEditing] = useState<boolean | null>(null);
  const [draft, setSelected] = useState<string[] | null>(null);
  const pendingPreferenceSave = useRef<{ slug: string; values: string[] } | null>(null);
  const [view, setView] = useState(location.capital);
  const ready = stored !== undefined;
  const choosing = editing ?? saved === null;
  const selected = (draft ?? saved ?? []).filter((id) => preferences.some((item) => item.id === id));
  const mainRef = useRef<HTMLElement>(null);
  const topCommunities = useMemo(() => communities
    .filter((community) => community.published)
    .map((community) => ({ community, result: preferenceAggregate(community, selected) }))
    .filter((item) => item.result.score !== null)
    .sort((a, b) => (b.result.score ?? 0) - (a.result.score ?? 0) || b.result.count - a.result.count || a.community.name.localeCompare(b.community.name))
    .slice(0, 10), [communities, selected]);

  useEffect(() => { warmBasemap(); }, []);

  useEffect(() => {
    if (!userDataReady || !pendingPreferenceSave.current) return;
    const { slug, values } = pendingPreferenceSave.current;
    pendingPreferenceSave.current = null;
    savePreferences(slug, values);
  }, [userDataReady]);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [choosing, ready]);

  useEffect(() => {
    if (choosing) void import("./InteractiveMap").catch(() => {});
  }, [choosing]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preferences") !== "1") return;
    Promise.resolve().then(() => { setEditing(true); window.history.replaceState(null, "", window.location.pathname); });
  }, []);

  useEffect(() => {
    if (!ready || new URLSearchParams(window.location.search).get("section") !== "compare") return;
    Promise.resolve().then(() => {
      setEditing(false);
      setCompareOpen(true);
      if (saved === null) savePreferences(location.slug, []);
      window.history.replaceState(null, "", window.location.pathname);
    });
  }, [ready, saved, location.slug]);

  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("saved");
    const item = bookmarks.find((entry) => entry.key === key);
    const community = item && communities.find((entry) => entry.id === item.id);
    if (!item || !community) return;
    Promise.resolve().then(() => {
      setSelected(item.preferences); savePreferences(location.slug, item.preferences); setEditing(false);
      setView({ name: community.name, center: [community.latitude, community.longitude], zoom: 14 });
      window.history.replaceState(null, "", window.location.pathname);
    });
  }, [bookmarks, communities, location.slug]);

  useEffect(() => {
    const dialog = stateDialog.current;
    if (pendingState && dialog && !dialog.open) { dialog.showModal(); dialog.querySelector("h2")?.focus({ preventScroll: true }); }
    if (!pendingState && dialog?.open) dialog.close();
  }, [pendingState]);

  function changeState(slug: string) {
    if (slug === location.slug || !locations.some((item) => item.slug === slug)) return;
    savePreferences(slug, selected);
    setPendingState(null);
    router.push(`/map/${slug}`);
  }

  function showPreferences(value: boolean) {
    if (value) setCompareOpen(false);
    if (!value) {
      if (!userDataReady) pendingPreferenceSave.current = { slug: location.slug, values: selected };
      savePreferences(location.slug, selected);
    }
    setEditing(value);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function toggleBookmark(community: Community) {
    if (savedPlaces.loading) return;
    if (!savedPlaces.userId) { router.push(`/login?next=${encodeURIComponent(`/map/${location.slug}`)}`); return; }
    const key = bookmarkId(community.id, selected);
    const success = await savedPlaces.toggle({ key, id: community.id, name: community.name, area: community.area, state: community.state ?? location.name.replace(" State", ""), preferences: [...selected] });
    setBookmarkNotice(success ? "" : "Could not save this place.");
  }

  function openCompare() {
    if (choosing) { savePreferences(location.slug, selected); setEditing(false); }
    setCompareOpen(true);
  }

  return (
    <main
      ref={mainRef}
      tabIndex={-1}
      className={choosing ? styles.preferencePage : `${styles.page} ${styles.fullMapPage}`}
      aria-label={
        choosing ? `Preferences for ${location.name}` : `${location.name} map`
      }
    >
      <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
      <header className={`${styles.header}${choosing ? "" : ` ${styles.fullMapHeader}`}`}>
        <Link href="/" className={styles.brand} aria-label="Commi home">
          commi<span>.</span>
        </Link>
        <div className={styles.headerActions}><Link href="/commi-research" className={styles.headerResearch}>Contribute data <span aria-hidden="true"><ArrowUpRight /></span></Link><ClientNav onCompare={openCompare} onPreferences={() => showPreferences(true)} /></div>
      </header>
      {catalogStatus === "offline" && <p role="alert" className={styles.bookmarkNotice}>Could not load current preferences. <button type="button" onClick={() => void refreshCatalog()}>Retry</button></p>}
      {choosing ? (
        <>
          <PreferencePicker selected={selected} onChange={setSelected} />
          <div className={styles.floatingAction}>
            <button type="button" onClick={() => showPreferences(false)}>
              Set preferences
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={styles.floatingMapControls}>
          <div className={styles.mapPreferences}>
            <ul
              className={styles.selectedPreferences}
              aria-label="Selected preferences"
              tabIndex={selected.length > 0 ? 0 : undefined}
            >
              {preferences
                .filter(({ id }) => selected.includes(id))
                .map(({ id, label }) => (
                  <li key={id}>{label}</li>
                ))}
            </ul>
            <div className={styles.preferenceActions}><button
              type="button"
              onClick={() => showPreferences(true)}
              aria-label="Add preferences"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg> Add
            </button>{selected.length > 0 && <button type="button" className={styles.preferenceReset} onClick={() => { setSelected([]); savePreferences(location.slug, []); }}>Reset</button>}</div>
          </div>
          <details className={styles.topPlaces}>
            <summary><div>Top <strong>10</strong> areas based on preference</div><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span></summary>
            {communitiesLoading ? <p>Loading places…</p> : communitiesError ? <p>Could not load places.</p> : !selected.length ? <p>Select preferences to see top places.</p> : topCommunities.length === 0 ? <p>No scores available for these preferences yet.</p> : (
              <ol>{topCommunities.map(({ community, result }, index) => <li key={community.id}><button type="button" onClick={(event) => { setView({ name: community.name, center: [community.latitude, community.longitude], zoom: 14 }); event.currentTarget.closest("details")?.removeAttribute("open"); }}><span className={styles.topPlaceRank}>{index + 1}</span><span className={styles.topPlaceName}><strong>{community.name}</strong><small>{community.area}{community.provisional ? " · Provisional" : ""}</small></span><span className={styles.topPlaceScore}><strong>{result.score}/100</strong></span></button></li>)}</ol>
            )}
          </details>
          <div className={styles.floatingSearch}>
            {!searchOpen ? <button type="button" className={styles.searchToggle} aria-expanded={false} onClick={() => setSearchOpen(true)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg> Search</button> : (
              <div className={styles.mapSearchControls}>
                <MapSearch location={location} communities={communities} onSelect={(target) => { setView(target); setSearchOpen(false); }} />
                <details className={styles.stateSelect} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }} onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
                  <summary aria-label={`Change state, current state ${location.name}`}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" /></svg><span>{location.name.replace(" State", "")}</span><svg className={styles.stateChevron} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg></summary>
                  <div className={styles.stateOptions}>{locations.map((item) => <button type="button" key={item.slug} className={item.slug === location.slug ? styles.stateOptionActive : ""} aria-current={item.slug === location.slug ? "location" : undefined} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); changeState(item.slug); }}><span>{item.name.replace(" State", "")}</span>{item.slug === location.slug && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>}</button>)}</div>
                </details>
                <button type="button" className={styles.searchClose} aria-label="Close search" onClick={() => setSearchOpen(false)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
              </div>
            )}
          </div>
          </div>
          <section
            className={`${styles.viewport} ${styles.fullMapViewport}`}
            aria-label={`Interactive map of ${location.name}`}
          >
            <MapExplorer location={location} view={view} selected={selected} communities={communities} isBookmarked={(id) => bookmarks.some((item) => item.key === bookmarkId(id, selected))} onBookmark={toggleBookmark} onStateSelect={setPendingState} />
            <div className={styles.heatLegend} role="note">
              <div className={styles.scoreLegend}><span>Low</span><i /><span>High</span></div>
            </div>
          </section>
          {communitiesError && <p role="alert" className={styles.bookmarkNotice}>{communitiesError}</p>}
          {bookmarkNotice && <p role="alert" className={styles.bookmarkNotice}>{bookmarkNotice}</p>}
          <CompareSheet open={compareOpen} onOpenChange={setCompareOpen}><ClientComparison compact state={location.slug} communities={communities} selected={selected} onPreferencesChange={(values) => { setSelected(values); savePreferences(location.slug, values); }} /></CompareSheet>
        </>
      )}
      <dialog ref={stateDialog} className={styles.stateDialog} onClose={() => setPendingState(null)} aria-labelledby="change-state-title">
        <h2 id="change-state-title" tabIndex={-1}>Move to {locations.find((item) => item.slug === pendingState)?.name}?</h2>
        <div className={styles.stateDialogActions}><button type="button" onClick={() => setPendingState(null)}>Cancel</button><button type="button" onClick={() => pendingState && changeState(pendingState)}>Move to state</button></div>
      </dialog>
    </main>
  );
}
