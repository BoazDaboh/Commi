"use client";

import { useLayoutEffect } from "react";

export default function HomeScroll() {
  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return null;
}
