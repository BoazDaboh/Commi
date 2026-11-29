"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DomEvent } from "leaflet";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import StateBoundary from "./StateBoundary";
import MapStatePicker from "./MapStatePicker";
import ScoreMarkers from "./ScoreMarkers";
import ScoreHeatmap from "./ScoreHeatmap";
import VectorBasemap from "./VectorBasemap";
import type { Community } from "@/lib/admin";
import { mapTiles, type MapLocation, type MapView } from "@/lib/locations";
import "leaflet/dist/leaflet.css";
import styles from "@/app/map/[location]/map.module.css";

function MapFocus({ view }: { view: MapView }) {
  const map = useMap();
  useEffect(() => {
    map.setView(view.center, view.zoom, { animate: false });
  }, [map, view]);
  return null;
}

function ResetView({ view }: { view: MapView }) {
  const map = useMap();
  return (
    <button
      className={styles.reset}
      type="button"
      onClick={() => map.setView(view.center, view.zoom, { animate: false })}
      aria-label="Reset map view"
      title="Reset view"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="7" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
      </svg>
    </button>
  );
}

function MapZoom() {
  const map = useMap();
  const control = useRef<HTMLDivElement>(null);
  useEffect(() => { if (control.current) DomEvent.disableClickPropagation(control.current); }, []);
  return <div ref={control} className={styles.mapZoom}>
    <button type="button" aria-label="Zoom in" onClick={() => map.zoomIn()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button>
    <button type="button" aria-label="Zoom out" onClick={() => map.zoomOut()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg></button>
  </div>;
}

export default function InteractiveMap({
  location,
  view,
  selected,
  communities,
  isBookmarked,
  onBookmark,
  onStateSelect,
}: {
  location: MapLocation;
  view: MapView;
  selected: string[];
  communities: Community[];
  isBookmarked: (id: string) => boolean;
  onBookmark: (community: Community) => void;
  onStateSelect: (slug: string) => void;
}) {
  const [tileError, setTileError] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lgaCenters = useMemo(() => {
    if (location.slug === "lagos") return undefined;
    const groups = new Map<string, { lat: number; lng: number; count: number }>();
    for (const item of communities) { const group = groups.get(item.area) ?? { lat: 0, lng: 0, count: 0 }; group.lat += item.latitude; group.lng += item.longitude; group.count++; groups.set(item.area, group); }
    return Array.from(groups, ([name, group]) => ({ name, center: [group.lat / group.count, group.lng / group.count] as [number, number] }));
  }, [communities, location.slug]);

  return (
    <>
      <MapContainer
        className={styles.map}
        center={view.center}
        zoom={view.zoom}
        minZoom={5}
        maxZoom={19}
        zoomControl={false}
        scrollWheelZoom={false}
        attributionControl
      >
        {tileError ? (
          <TileLayer
            url={mapTiles.url}
            attribution={mapTiles.attribution}
            eventHandlers={{
              tileerror: () => setFallbackError(true),
              tileload: () => setFallbackError(false),
            }}
          />
        ) : (
          <VectorBasemap key={attempt} onError={setTileError} />
        )}
        <MapFocus view={view} />
        <ScoreHeatmap communities={communities} selected={selected} lgaCenters={lgaCenters} />
        <ScoreMarkers lgaCenters={lgaCenters} communities={communities} selected={selected} isBookmarked={isBookmarked} onBookmark={onBookmark} />
        <StateBoundary slug={location.slug} />
        <MapStatePicker current={location.slug} onChoose={onStateSelect} />
        <MapZoom />
        <ResetView view={view} />
      </MapContainer>
      {fallbackError && (
        <div className={styles.tileStatus} role="status">
          Map tiles couldn’t load.
          <button
            type="button"
            onClick={() => {
              setTileError(false);
              setFallbackError(false);
              setAttempt((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
    </>
  );
}
