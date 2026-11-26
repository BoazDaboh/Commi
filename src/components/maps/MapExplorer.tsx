"use client";

import dynamic from "next/dynamic";
import type { Community } from "@/lib/admin";
import type { MapLocation, MapView } from "@/lib/locations";
import MapPreloader from "./MapPreloader";

const InteractiveMap = dynamic(() => import("./InteractiveMap"), {
  ssr: false,
  loading: () => <MapPreloader />,
});

export default function MapExplorer({
  location,
  view,
  selected,
  communities,
  isBookmarked,
  onBookmark,
}: {
  location: MapLocation;
  view: MapView;
  selected: string[];
  communities: Community[];
  isBookmarked: (id: string) => boolean;
  onBookmark: (community: Community) => void;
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
    />
  );
}
