"use client";

import { useEffect } from "react";
import { divIcon, geoJSON } from "leaflet";
import { GeoJSON, MapContainer, Marker, ZoomControl, useMap } from "react-leaflet";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import boundaries from "@/data/boundaries/southwest.json";
import type { Community } from "@/lib/admin";
import ScoreMarkers from "./ScoreMarkers";
import VectorBasemap from "./VectorBasemap";
import "leaflet/dist/leaflet.css";
import styles from "@/app/commi-research/contribute.module.css";

const states = (boundaries as FeatureCollection<Polygon | MultiPolygon, { shapeName: string }>).features;
const centers: Record<string, [number, number]> = { Lagos: [6.56, 3.4], Ogun: [6.95, 3.45], Oyo: [8.15, 3.55], Osun: [7.65, 4.55], Ondo: [7.08, 5.05], Ekiti: [7.75, 5.2] };

function MapFocus({ state, community }: { state: string; community?: Community }) {
  const map = useMap();
  useEffect(() => {
    if (community) { map.setView([community.latitude, community.longitude], 14); return; }
    const feature = states.find((item) => item.properties.shapeName === state);
    if (feature) map.fitBounds(geoJSON(feature).getBounds(), { padding: [24, 24], maxZoom: 10 });
    else map.fitBounds(geoJSON(boundaries as FeatureCollection<Polygon | MultiPolygon>).getBounds(), { padding: [20, 20] });
  }, [map, state, community]);
  return null;
}

export default function ResearchMap({ communities, state, selected, onState, onSelect, onRate }: { communities: Community[]; state: string; selected: string; onState: (name: string) => void; onSelect: (id: string) => void; onRate: (community: Community) => void }) {
  const community = communities.find((item) => item.id === selected);
  return <MapContainer className={styles.map} center={[7.5, 4.2]} zoom={7} minZoom={6} maxZoom={18} scrollWheelZoom={false} zoomControl={false}>
    {state && <VectorBasemap />}
    <MapFocus state={state} community={community} />
    {states.filter((feature) => !state || feature.properties.shapeName === state).map((feature) => <GeoJSON key={feature.properties.shapeName} data={feature} style={{ color: "#d85a32", weight: 2, fillColor: "#fff0e7", fillOpacity: state ? 0.03 : 0.85 }} eventHandlers={state ? undefined : { click: () => onState(feature.properties.shapeName) }} />)}
    {!state && states.map((feature) => { const name = feature.properties.shapeName; return <Marker key={name} position={centers[name]} icon={divIcon({ className: styles.stateLabel, html: `<span>${name}</span>`, iconSize: [1, 1] })} title={name} eventHandlers={{ click: () => onState(name) }} />; })}
    {state === "Lagos" && <ScoreMarkers communities={communities} selected={[]} activeId={selected} onSelect={onSelect} onRate={onRate} showAvailableScores />}
    <ZoomControl position="bottomright" />
  </MapContainer>;
}
