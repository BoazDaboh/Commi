"use client";
import { useEffect, useState } from "react";
import type { Community } from "@/lib/admin";
import { fetchCommunities } from "@/lib/community-api";

export default function useMapPreviewCommunities(state?: string) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let disposed = false;
    let controller: AbortController | undefined;
    let inFlight = false;
    async function load() {
      if (inFlight || disposed) return;
      inFlight = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 45000);
      try {
        const rows = await fetchCommunities(controller.signal, false, state);
        if (!disposed) { setCommunities(rows); setError(""); }
      } catch {
        if (!disposed) setError("Could not load communities. Check your connection and refresh.");
      } finally {
        clearTimeout(timeout); inFlight = false;
        if (!disposed) setLoading(false);
      }
    }
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    void load();
    window.addEventListener("focus", refresh);
    window.addEventListener("commi-community-data-changed", refresh);
    const interval = window.setInterval(refresh, 60000);
    return () => { disposed = true; window.removeEventListener("focus", refresh); window.removeEventListener("commi-community-data-changed", refresh); window.clearInterval(interval); controller?.abort(); };
  }, [state]);
  return { communities, error, loading };
}
