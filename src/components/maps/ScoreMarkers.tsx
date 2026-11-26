"use client";

import { useState } from "react";
import { divIcon } from "leaflet";
import { Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { lagosLgas } from "@/lib/lagos-lgas";
import places from "@/data/lagos-places.json";
import { preferences } from "@/lib/preferences";
import { preferenceAggregate, scoreLabel } from "@/lib/map-scoring";
import type { Community } from "@/lib/admin";
import styles from "@/app/map/[location]/map.module.css";

const lgas = lagosLgas.flatMap(([name, reference]) => {
  const place = places.places.find((item) => item.name.toLowerCase() === reference.toLowerCase());
  return place ? [{ name, center: [place.center[0], place.center[1]] as [number, number] }] : [];
});

function nameIcon(name: string, kind: "lga" | "community", active = false) {
  const text = name.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
  return divIcon({ className: `${kind === "lga" ? styles.lgaMapName : styles.communityMapName}${active ? ` ${styles.activeMapName}` : ""}`, html: `<span>${text}</span>`, iconSize: [1, 1], iconAnchor: [0, 0] });
}

export default function ScoreMarkers({ communities, selected, onSelect, activeId, isBookmarked, onBookmark, onRate, showAvailableScores = false }: { communities: Community[]; selected: string[]; onSelect?: (id: string) => void; activeId?: string; isBookmarked?: (id: string) => boolean; onBookmark?: (community: Community) => void; onRate?: (community: Community) => void; showAvailableScores?: boolean }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  if (zoom < 13) return <>{lgas.map(({ name, center }) => <Marker key={name} position={center} icon={nameIcon(name, "lga")} title={`${name} local government`} eventHandlers={{ click: () => map.setView(center, 13) }} />)}</>;
  return <>{communities.map((community) => {
    const shownPreferences = showAvailableScores ? preferences.filter((item) => community.scores[item.id] != null).map((item) => item.id) : selected;
    const result = preferenceAggregate(community, shownPreferences);
    return <Marker key={community.id} position={[community.latitude, community.longitude]} icon={nameIcon(community.name, "community", activeId === community.id)} title={`${community.name}, ${community.area}`} eventHandlers={onSelect ? { click: () => onSelect(community.id) } : undefined}>
      <Popup className={styles.communityPopup} closeButton={false}><div className={styles.popupContent}>
        <div className={styles.popupHeader}><span className={styles.popupEyebrow}>COMMUNITY</span><div className={styles.popupActions}>
          {onBookmark && <button type="button" className={styles.popupAction} aria-label={isBookmarked?.(community.id) ? "Remove bookmark" : "Bookmark community and preferences"} aria-pressed={Boolean(isBookmarked?.(community.id))} title={isBookmarked?.(community.id) ? "Remove bookmark" : "Save community and preferences"} onClick={() => onBookmark(community)}><svg viewBox="0 0 24 24" width="20" height="20" fill={isBookmarked?.(community.id) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" /></svg></button>}
        </div></div>
        <div className={styles.popupIdentity}><h2>{community.name}</h2><p>{community.area} <span>·</span> Lagos</p></div>
        {community.dataKind === "demo" && <span className={styles.popupDemo}>Simulated data</span>}
        <div className={styles.popupResult}><div><small>OVERALL RATING BASED ON PREFERENCES</small><strong>{result.score == null ? "Unknown" : <>{result.score}<span> / 100</span></>}</strong></div></div>
        {shownPreferences.length ? <div className={styles.popupBreakdown}><h3>Preference breakdown</h3><div className={styles.popupScores}>{shownPreferences.map((id) => <div key={id}><span>{preferences.find((item) => item.id === id)?.label ?? id}</span><strong>{scoreLabel(community.scores[id])}</strong></div>)}</div></div> : <p className={styles.popupEmpty}>{showAvailableScores ? "No ratings yet." : "Choose preferences to see ratings."}</p>}
        {onRate && <button type="button" className={styles.popupRate} onClick={() => onRate(community)}>Rate community preferences</button>}
      </div></Popup>
    </Marker>;
  })}</>;
}
