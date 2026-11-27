"use client";

import { useEffect, useRef, useState } from "react";

export default function useMapInteraction() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!active) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-map-sheet]")) return;
      if (event.target instanceof Node && !mapContainer.current?.contains(event.target)) setActive(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [active]);
  return { mapContainer, active, setActive };
}
