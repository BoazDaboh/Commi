"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { useMap } from "react-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { protectBasemapCleanup } from "./protectBasemapCleanup";
import "maplibre-gl/dist/maplibre-gl.css";

export default function VectorBasemap({ onLoading, onError }: { onLoading?: Dispatch<SetStateAction<boolean>>; onError?: Dispatch<SetStateAction<boolean>> }) {
  const map = useMap();
  useEffect(() => {
    let layer: ReturnType<typeof maplibreGL> | undefined;
    let loaded = false;
    let disposed = false;
    const timeout = window.setTimeout(() => { if (!disposed && !loaded) { onLoading?.(false); onError?.(true); } }, 8000);
    const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> <a href="https://openfreemap.org/">OpenFreeMap</a>';
    try {
      setWorkerUrl("/maps/maplibre-gl-worker.mjs");
      layer = maplibreGL({ style: "/maps/commi-style.json", attributionControl: false, fadeDuration: 0 });
      protectBasemapCleanup(layer);
      layer.addTo(map);
      map.attributionControl?.addAttribution(attribution);
      const gl = layer.getMaplibreMap();
      const finish = () => { loaded = true; window.clearTimeout(timeout); if (!disposed) { onLoading?.(false); onError?.(false); } };
      if (gl.loaded()) finish(); else gl.once("load", finish);
    } catch {
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
      layer = undefined;
      window.clearTimeout(timeout);
      onLoading?.(false); onError?.(true);
    }
    return () => { disposed = true; window.clearTimeout(timeout); if (layer && map.hasLayer(layer)) map.removeLayer(layer); map.attributionControl?.removeAttribution(attribution); };
  }, [map, onLoading, onError]);
  return null;
}
