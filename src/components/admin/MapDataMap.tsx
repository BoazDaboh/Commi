"use client";

import { useEffect } from "react";
import { MapContainer, useMap } from "react-leaflet";
import { latLngBounds } from "leaflet";
import { locations } from "@/lib/locations";
import type { Community } from "@/lib/admin";
import ScoreMarkers from "@/components/maps/ScoreMarkers";
import ScoreHeatmap from "@/components/maps/ScoreHeatmap";
import VectorBasemap from "@/components/maps/VectorBasemap";
import StateBoundary from "@/components/maps/StateBoundary";
import "leaflet/dist/leaflet.css";
import styles from "./admin.module.css";

function Focus({ community }: { community?: Community }) {
  const map = useMap();
  const latitude = community?.latitude;
  const longitude = community?.longitude;
  useEffect(() => {
    if (latitude != null && longitude != null) map.setView([latitude, longitude], 13, { animate: false });
  }, [map, latitude, longitude]);
  return null;
}

export default function MapDataMap({ communities, selected, active, onSelect, onRate }: { communities: Community[]; selected: string[]; active?: Community; onSelect: (id: string) => void; onRate: (community: Community) => void }) {
  const location = locations[0];
  return <MapContainer className={styles.adminInteractiveMap} center={location.capital.center} zoom={10} minZoom={8} maxZoom={18} maxBounds={latLngBounds(location.bounds).pad(.25)} maxBoundsViscosity={1} scrollWheelZoom={false}>
    <VectorBasemap />
    <StateBoundary slug="lagos" />
    <Focus community={active} />
    <ScoreHeatmap communities={communities} selected={selected} />
    <ScoreMarkers communities={communities} selected={selected} activeId={active?.id} onSelect={onSelect} onRate={onRate} />
  </MapContainer>;
}
