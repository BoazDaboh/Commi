"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { divIcon } from "leaflet";
import Link from "next/link";
import { Marker, useMap } from "react-leaflet";
import { lagosLgas } from "@/lib/lagos-lgas";
import places from "@/data/lagos-places.json";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import { preferenceAggregate, scoreLabel } from "@/lib/map-scoring";
import type { Community, Preference } from "@/lib/admin";
import styles from "@/app/map/[location]/map.module.css";
import useMapViewport from "./useMapViewport";
import useSheetDrag from "./useSheetDrag";

const lgas = lagosLgas.flatMap(([name, reference]) => {
  const place = places.places.find((item) => item.name.toLowerCase() === reference.toLowerCase());
  return place ? [{ name, center: [place.center[0], place.center[1]] as [number, number] }] : [];
});

function nameIcon(name: string, kind: "lga" | "community", active = false) {
  const text = name.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
  return divIcon({ className: `${kind === "lga" ? styles.lgaMapName : styles.communityMapName}${active ? ` ${styles.activeMapName}` : ""}`, html: `<span>${text}</span>`, iconSize: [1, 1], iconAnchor: [0, 0] });
}

function CommunitySheet({ community, preferences, selected, showAvailableScores, isBookmarked, onBookmark, onRate, onClose }: {
  community: Community; preferences: Preference[]; selected: string[]; showAvailableScores: boolean;
  isBookmarked?: (id: string) => boolean; onBookmark?: (community: Community) => void;
  onRate?: (community: Community) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const handleDrag = useSheetDrag(dialog, onClose);
  useEffect(() => { const node = dialog.current; if (node && !node.open) node.showModal(); }, []);
  const shown = showAvailableScores ? preferences.filter((item) => item.enabled && community.scores[item.id] != null).map((item) => item.id) : selected;
  const result = preferenceAggregate(community, shown);
  const saved = Boolean(isBookmarked?.(community.id));
  return createPortal(<dialog ref={dialog} data-map-sheet className={styles.communitySheet} aria-labelledby="community-sheet-title" autoFocus onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.sheetContent}>
      <span className={styles.sheetHandle} aria-hidden="true" {...handleDrag} />
      <header className={styles.sheetHeader}>
        <div className={styles.sheetIdentity}><h2 id="community-sheet-title">{community.name}</h2><p>{community.area}, {community.state ?? "Lagos"}</p></div>
        <div className={styles.sheetActions}>
          {onBookmark && <button type="button" aria-label={saved ? "Remove bookmark" : "Bookmark community and preferences"} aria-pressed={saved} onClick={() => onBookmark(community)}><svg viewBox="0 0 24 24" width="23" height="23" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" /></svg></button>}
          <button type="button" aria-label="Close community details" onClick={onClose}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
      </header>
      <div className={styles.sheetBody}>
      {community.provisional && <p className={styles.sheetProvisional}>Provisional research</p>}
      {community.nameProvisional && <p className={styles.sheetProvisional}>Community name is provisional</p>}
      {community.dataKind === "demo" && <p className={styles.sheetProvisional}>Simulated data</p>}
      {onRate && <button type="button" className={styles.sheetRate} onClick={() => { onClose(); onRate(community); }}>Rate community <span aria-hidden="true"><ArrowUpRight /></span></button>}
      <div className={styles.sheetRating}><span>Overall rating</span><strong>{result.score == null ? "Unknown" : <>{result.score}<small> / 100</small></>}</strong></div>
      {shown.length ? <section className={styles.sheetBreakdown} aria-label="Preference ratings"><h3>Preferences</h3>{shown.map((id) => <div key={id}><span>{preferences.find((item) => item.id === id)?.label ?? id}</span><strong>{scoreLabel(community.scores[id])}</strong></div>)}</section> : <p className={styles.sheetEmpty}>{showAvailableScores ? "No ratings yet." : "Choose preferences to see ratings."}</p>}
      <div className={styles.sheetLinks}>
        {onBookmark && <Link href={`/commi-research?community=${encodeURIComponent(community.id)}`}>Contribute data <span aria-hidden="true"><ArrowUpRight /></span></Link>}
        {(onBookmark || showAvailableScores) && <Link href={`/?feedback_community=${encodeURIComponent(community.name + " · " + community.area + ", " + (community.state ?? "Lagos"))}#feedback`}>Report a problem <span aria-hidden="true"><ArrowUpRight /></span></Link>}
      </div>
      </div>
    </div>
  </dialog>, document.body);
}

export default function ScoreMarkers({ communities, selected, onSelect, activeId, isBookmarked, onBookmark, onRate, showAvailableScores = false, showLgaLabels = true, showCommunityNames = false, lgaCenters }: { communities: Community[]; selected: string[]; onSelect?: (id: string) => void; activeId?: string; isBookmarked?: (id: string) => boolean; onBookmark?: (community: Community) => void; onRate?: (community: Community) => void; showAvailableScores?: boolean; showLgaLabels?: boolean; showCommunityNames?: boolean; lgaCenters?: { name: string; center: [number, number] }[] }) {
  const { all: preferences } = usePreferenceCatalog();
  const map = useMap();
  const { zoom, bounds } = useMapViewport(0.25);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const community = communities.find((item) => item.id === sheetId);
  const visibleCommunities = zoom >= 13 || showCommunityNames ? communities.filter((item) => bounds.contains([item.latitude, item.longitude])) : [];
  const labels = showCommunityNames && zoom < 13 ? (() => {
    const occupied = new Set<string>();
    return visibleCommunities.filter((item) => {
      const point = map.latLngToContainerPoint([item.latitude, item.longitude]);
      const cell = `${Math.floor(point.x / 110)}:${Math.floor(point.y / 36)}`;
      if (occupied.has(cell)) return false;
      occupied.add(cell);
      return true;
    });
  })() : visibleCommunities;
  return <>
    {zoom < 13 && !showCommunityNames ? showLgaLabels && (lgaCenters ?? lgas).map(({ name, center }) => <Marker key={name} position={center} icon={nameIcon(name, "lga")} title={`${name} local government`} eventHandlers={{ click: () => map.setView(center, 13) }} />) : labels.map((item) => <Marker key={item.id} position={[item.latitude, item.longitude]} icon={nameIcon(item.name, "community", activeId === item.id)} title={`${item.name}, ${item.area}`} eventHandlers={{ click: () => { onSelect?.(item.id); setSheetId(item.id); } }} />)}
    {community && <CommunitySheet key={community.id} community={community} preferences={preferences} selected={selected} showAvailableScores={showAvailableScores} isBookmarked={isBookmarked} onBookmark={onBookmark} onRate={onRate} onClose={() => setSheetId(null)} />}
  </>;
}
