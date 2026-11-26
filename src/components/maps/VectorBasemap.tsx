"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { useMap } from "react-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import "maplibre-gl/dist/maplibre-gl.css";

export default function VectorBasemap({ onLoading, onError }: { onLoading?: Dispatch<SetStateAction<boolean>>; onError?: Dispatch<SetStateAction<boolean>> }) {
  const map = useMap();
  useEffect(() => {
    let layer: ReturnType<typeof maplibreGL> | undefined;
    let loaded = false;
    let disposed = false;
    const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> <a href="https://openfreemap.org/">OpenFreeMap</a>';
    try {
      setWorkerUrl("/maps/maplibre-gl-worker.mjs");
      layer = maplibreGL({ style: "/maps/commi-style.json", attributionControl: false });
      layer.addTo(map);
      map.attributionControl?.addAttribution(attribution);
      const gl = layer.getMaplibreMap();
      gl.once("load", () => { loaded = true; if (!disposed) onLoading?.(false); });
      gl.on("error", (event) => { if (!loaded && event.error && !disposed) { onLoading?.(false); onError?.(true); } });
    } catch {
      onLoading?.(false); onError?.(true);
    }
    return () => { disposed = true; if (layer) map.removeLayer(layer); map.attributionControl?.removeAttribution(attribution); };
  }, [map, onLoading, onError]);
  return null;
}
