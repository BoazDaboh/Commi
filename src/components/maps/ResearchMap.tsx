"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { divIcon, DomEvent, geoJSON } from "leaflet";
import { Circle, GeoJSON, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import boundaries from "@/data/boundaries/southwest.json";
import type { Community } from "@/lib/admin";
import { mapTiles } from "@/lib/locations";
import ScoreMarkers from "./ScoreMarkers";
import VectorBasemap from "./VectorBasemap";
import "leaflet/dist/leaflet.css";
import styles from "@/app/commi-research/contribute.module.css";

const states = (boundaries as FeatureCollection<Polygon | MultiPolygon, { shapeName: string }>).features;
const centers: Record<string, [number, number]> = { Lagos: [6.56, 3.4], Ogun: [6.95, 3.45], Oyo: [8.15, 3.55], Osun: [7.65, 4.55], Ondo: [7.08, 5.05], Ekiti: [7.75, 5.2] };

function MapFocus({ state, community, position, adjusting }: { state: string; community?: Community; position: [number, number] | null; adjusting: boolean }) {
  const map = useMap();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!map.getPane("mapPane")?.isConnected) return;
      if (position) { map.setView(position, adjusting && map.getZoom() >= 13 ? map.getZoom() : 15, { animate: false }); return; }
      if (community) { map.setView([community.latitude, community.longitude], 14, { animate: false }); return; }
      const feature = states.find((item) => item.properties.shapeName === state);
      if (feature) map.fitBounds(geoJSON(feature).getBounds(), { padding: [24, 24], maxZoom: 10, animate: false });
      else map.fitBounds(geoJSON(boundaries as FeatureCollection<Polygon | MultiPolygon>).getBounds(), { padding: [20, 20], animate: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [map, state, community, position, adjusting]);
  return null;
}

function PickLocation({ onChange }: { onChange: (position: [number, number]) => void }) {
  useMapEvents({ click: (event) => onChange([event.latlng.lat, event.latlng.lng]) });
  return null;
}

function ResearchZoom() {
  const map = useMap();
  const control = useRef<HTMLDivElement>(null);
  useEffect(() => { if (control.current) DomEvent.disableClickPropagation(control.current); }, []);
  return <div ref={control} className={styles.researchZoom}><button type="button" aria-label="Zoom in" onClick={() => map.zoomIn()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></button><button type="button" aria-label="Zoom out" onClick={() => map.zoomOut()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg></button></div>;
}

const locationIcon = divIcon({ className: styles.locationPin, html: '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true"><path d="M16 40S2 26.5 2 16a14 14 0 1 1 28 0C30 26.5 16 40 16 40Z" fill="#e86037" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="16" cy="16" r="5" fill="#fff"/></svg>', iconSize: [32, 42], iconAnchor: [16, 40] });

export default function ResearchMap({ communities, state, selected, position, adjusting, showCommunityNames, onPositionChange, onState, onSelect, onRate }: { communities: Community[]; state: string; selected: string; position: [number, number] | null; adjusting: boolean; showCommunityNames: boolean; onPositionChange: (position: [number, number]) => void; onState: (name: string) => void; onSelect: (id: string) => void; onRate: (community: Community) => void }) {
  const [hasBasemap, setHasBasemap] = useState(false);
  const [basemapError, setBasemapError] = useState(false);
  useEffect(() => {
    if (!state && !position) return;
    let active = true;
    void Promise.resolve().then(() => { if (active) setHasBasemap(true); });
    return () => { active = false; };
  }, [state, position]);
  const community = communities.find((item) => item.id === selected);
  const lgaCenters = useMemo(() => {
    if (!state || state === "Lagos") return [];
    const groups = new Map<string, { lat: number; lng: number; count: number }>();
    for (const item of communities) { const current = groups.get(item.area) ?? { lat: 0, lng: 0, count: 0 }; current.lat += item.latitude; current.lng += item.longitude; current.count++; groups.set(item.area, current); }
    return Array.from(groups, ([name, value]) => ({ name, center: [value.lat / value.count, value.lng / value.count] as [number, number] }));
  }, [communities, state]);
  return <div className={!state && !position ? styles.researchMapOverview : undefined}><MapContainer className={styles.map} center={[7.5, 4.2]} zoom={7} minZoom={6} maxZoom={18} scrollWheelZoom={false} zoomControl={false}>
    {hasBasemap && (basemapError ? <TileLayer url={mapTiles.url} attribution={mapTiles.attribution} /> : <VectorBasemap onError={setBasemapError} />)}
    <MapFocus state={state} community={community} position={position} adjusting={adjusting} />
    {!position && states.filter((feature) => !state || feature.properties.shapeName === state).map((feature) => <GeoJSON key={feature.properties.shapeName} data={feature} style={{ color: "#d85a32", weight: 2, fillColor: "#fff0e7", fillOpacity: state ? 0.03 : 0.85 }} eventHandlers={state ? undefined : { click: () => onState(feature.properties.shapeName) }} />)}
    {!state && !position && states.map((feature) => { const name = feature.properties.shapeName; return <Marker key={name} position={centers[name]} icon={divIcon({ className: styles.stateLabel, html: `<span>${name}</span>`, iconSize: [1, 1] })} title={name} eventHandlers={{ click: () => onState(name) }} />; })}
    {position && <>{adjusting && <PickLocation onChange={onPositionChange} />}<Circle center={position} radius={250} pathOptions={{ color: "#e86037", weight: 1.5, opacity: 0.5, fillColor: "#e86037", fillOpacity: 0.12 }} interactive={false} /><Marker position={position} icon={locationIcon} draggable={adjusting} title={adjusting ? "Drag to your area" : "Your location"} eventHandlers={adjusting ? { dragend: (event) => { const point = event.target.getLatLng(); onPositionChange([point.lat, point.lng]); } } : undefined} /></>}
    {state && <ScoreMarkers lgaCenters={state === "Lagos" ? undefined : lgaCenters} communities={communities} selected={[]} activeId={selected} onSelect={onSelect} onRate={onRate} showAvailableScores showCommunityNames={showCommunityNames} />}
    <ResearchZoom />
  </MapContainer></div>;
}
