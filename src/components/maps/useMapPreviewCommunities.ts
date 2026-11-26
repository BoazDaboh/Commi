"use client";

import { useEffect, useState } from "react";
import { demoWorkspace } from "@/lib/admin-demo";
import type { Community } from "@/lib/admin";
import { fetchCommunities } from "@/lib/community-api";

export default function useMapPreviewCommunities() {
  const [communities, setCommunities] = useState<Community[]>(demoWorkspace.publishedCommunities);
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(window.location.hostname)) return;
    const controller = new AbortController();
    fetchCommunities(controller.signal).then((rows) => {
      if (!Array.isArray(rows)) return;
      setCommunities(rows.map((row) => {
        let local: { scores?: Record<string, number | null>; dataKind?: "demo" | "research" } = {};
        try { local = JSON.parse(localStorage.getItem(`commi-scores-db-${row.id}`) ?? "{}"); } catch { /* No local scores. */ }
        return { id: `db-${row.id}`, name: row.name, area: row.area, latitude: row.latitude, longitude: row.longitude, source: row.source, updated: row.review_status, status: "draft", scores: local.scores ?? {}, dataKind: local.dataKind === "demo" ? "demo" : "research", published: false };
      }));
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  return communities;
}
