"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import styles from "@/app/map/[location]/map.module.css";
import type { Community } from "@/lib/admin";
import type { MapLocation, MapView } from "@/lib/locations";
import MapPreloader from "./MapPreloader";

function MapLoadFallback() {
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  return timedOut ? <div className={styles.mapPreloader} role="alert"><div>Map could not load. <button type="button" onClick={() => window.location.reload()}>Retry</button></div></div> : <MapPreloader />;
}
const InteractiveMap = dynamic(() => import("./InteractiveMap"), {
  ssr: false,
  loading: () => <MapLoadFallback />,
});

export default function MapExplorer({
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
  return (
    <InteractiveMap
      key={location.slug}
      location={location}
      view={view}
      selected={selected}
      communities={communities}
      isBookmarked={isBookmarked}
      onBookmark={onBookmark}
      onStateSelect={onStateSelect}
    />
  );
}
