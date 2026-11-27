"use client";

import { GeoJSON } from "react-leaflet";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import boundaries from "@/data/boundaries/southwest.json";

export default function MapStatePicker({ current, onChoose }: { current: string; onChoose: (state: string) => void }) {
  return <>{(boundaries as FeatureCollection<Polygon | MultiPolygon, { shapeName: string }>).features.filter((feature) => feature.properties.shapeName.toLowerCase() !== current).map((feature) =>
    <GeoJSON key={feature.properties.shapeName} data={feature} style={{ color: "#d96a49", weight: 1, opacity: 0.65, fillColor: "#efb29d", fillOpacity: 0.08 }} eventHandlers={{ click: () => onChoose(feature.properties.shapeName.toLowerCase()) }} />
  )}</>;
}
