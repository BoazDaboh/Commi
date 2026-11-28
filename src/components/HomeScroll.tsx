"use client";

import { useLayoutEffect } from "react";

export default function HomeScroll() {
  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    let frame = 0;
    const reset = () => {
      if (window.location.hash) return;
      window.scrollTo({ top: 0, behavior: "instant" });
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
      });
    };
    reset();
    window.addEventListener("pageshow", reset);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pageshow", reset); window.history.scrollRestoration = previousRestoration; };
  }, []);
  return null;
}
