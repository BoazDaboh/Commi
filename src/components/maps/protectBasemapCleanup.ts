import type { maplibreGL } from "@maplibre/maplibre-gl-leaflet";

type BasemapLayer = ReturnType<typeof maplibreGL>;

export function protectBasemapCleanup(layer: BasemapLayer) {
  const remove = layer.onRemove;
  layer.onRemove = function (map) {
    const renderer = this.getMaplibreMap();
    const container = this.getContainer();
    const pane = map.getPane("tilePane");
    if (renderer && pane && container?.parentNode === pane) return remove.call(this, map);

    container?.remove();
    try { renderer?.remove(); } catch { /* A partially initialized renderer may already be gone. */ }
    return this;
  };
}
