"use client";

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
import MapPreloader from "./MapPreloader";
import useMapPreviewCommunities from "./useMapPreviewCommunities";
import ClientComparison from "./ClientComparison";
import type { MapLocation } from "@/lib/locations";
import type { Community } from "@/lib/admin";
import { preferences } from "@/lib/preferences";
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

export default function MapExperience({ location }: { location: MapLocation }) {
  const communities = useMapPreviewCommunities();
  const router = useRouter();
  const savedPlaces = useSavedPlaces();
  const bookmarks = savedPlaces.places;
  const [bookmarkNotice, setBookmarkNotice] = useState("");
  const stored = useSyncExternalStore(
    subscribePreferences,
    () => readPreferences(location.slug),
    serverPreferences,
  );
  const saved = useMemo(() => parsePreferences(stored), [stored]);
  const [editing, setEditing] = useState<boolean | null>(null);
  const [draft, setSelected] = useState<string[] | null>(null);
  const [view, setView] = useState(location.capital);
  const ready = stored !== undefined;
  const choosing = editing ?? saved === null;
  const selected = draft ?? saved ?? [];
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [choosing, ready]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preferences") !== "1") return;
    Promise.resolve().then(() => { setEditing(true); window.history.replaceState(null, "", window.location.pathname); });
  }, []);

  useEffect(() => {
    if (!ready || new URLSearchParams(window.location.search).get("section") !== "compare") return;
    Promise.resolve().then(() => {
      setEditing(false);
      if (saved === null) savePreferences(location.slug, []);
      window.history.replaceState(null, "", window.location.pathname);
      window.setTimeout(() => document.getElementById("client-compare-title")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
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

  function showPreferences(value: boolean) {
    if (!value) savePreferences(location.slug, selected);
    setEditing(value);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function toggleBookmark(community: Community) {
    if (savedPlaces.loading) return;
    if (!savedPlaces.userId) { router.push("/login?next=%2Fmap%2Flagos"); return; }
    const key = bookmarkId(community.id, selected);
    const success = await savedPlaces.toggle({ key, id: community.id, name: community.name, area: community.area, preferences: [...selected] });
    setBookmarkNotice(success ? "" : "Could not save this place.");
  }

  function goToSection(id: string) {
    if (choosing) { savePreferences(location.slug, selected); setEditing(false); }
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  if (!ready) return <MapPreloader fullPage />;

  return (
    <main
      ref={mainRef}
      tabIndex={-1}
      className={choosing ? styles.preferencePage : styles.page}
      aria-label={
        choosing ? `Preferences for ${location.name}` : `${location.name} map`
      }
    >
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Commi home">
          commi<span>.</span>
        </Link>
        {choosing ? (
          <span className={styles.selectedState}>{location.name}</span>
        ) : (
          <MapSearch
            location={location}
            onSelect={(target) => setView({ ...target })}
          />
        )}
        <div className={styles.headerActions}><Link href="/commi-research" className={styles.headerResearch}>Add to research</Link><ClientNav onCompare={() => goToSection("client-compare-title")} onPreferences={() => { setEditing(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} /></div>
      </header>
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
              + add
            </button>{selected.length > 0 && <button type="button" className={styles.preferenceReset} onClick={() => { setSelected([]); savePreferences(location.slug, []); }}>Reset</button>}</div>
          </div>
          <section
            className={styles.viewport}
            aria-label={`Interactive map of ${location.name}`}
          >
            <div className={styles.locationBadge}>
              <span aria-hidden="true" />
              <h1>{view.name}</h1>
            </div>
            <MapExplorer location={location} view={view} selected={selected} communities={communities} isBookmarked={(id) => bookmarks.some((item) => item.key === bookmarkId(id, selected))} onBookmark={toggleBookmark} />
            <div className={styles.heatLegend} role="note">
              <div className={styles.scoreLegend}><span>Low</span><i /><span>High</span></div>
            </div>
          </section>
          {bookmarkNotice && <p role="alert" className={styles.bookmarkNotice}>{bookmarkNotice}</p>}
          <ClientComparison communities={communities} selected={selected} onPreferencesChange={(values) => { setSelected(values); savePreferences(location.slug, values); }} />
        </>
      )}
    </main>
  );
}
