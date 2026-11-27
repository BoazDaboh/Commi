"use client";

import { useState } from "react";
import { useMap, useMapEvents } from "react-leaflet";

export default function useMapViewport(padding: number) {
  const map = useMap();
  const [viewport, setViewport] = useState(() => ({ zoom: map.getZoom(), bounds: map.getBounds().pad(padding) }));
  useMapEvents({ moveend: () => setViewport({ zoom: map.getZoom(), bounds: map.getBounds().pad(padding) }) });
  return viewport;
}
