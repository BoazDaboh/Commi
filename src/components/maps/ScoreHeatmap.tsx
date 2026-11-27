"use client";

import { useEffect } from "react";
import { divIcon } from "leaflet";
import { Marker, Pane, useMap } from "react-leaflet";
import type { Community } from "@/lib/admin";
import { lagosLgas } from "@/lib/lagos-lgas";
import places from "@/data/lagos-places.json";
import { lgaAggregate, preferenceAggregate } from "@/lib/map-scoring";
import styles from "@/app/map/[location]/map.module.css";
import useMapViewport from "./useMapViewport";

const lgas = lagosLgas.flatMap(([name, reference]) => {
  const place = places.places.find((item) => item.name.toLowerCase() === reference.toLowerCase());
  return place ? [{ name, center: [place.center[0], place.center[1]] as [number, number] }] : [];
});

export default function ScoreHeatmap({ communities, selected, lgaCenters }: { communities: Community[]; selected: string[]; lgaCenters?: { name: string; center: [number, number] }[] }) {
  const map = useMap();
  const { zoom, bounds } = useMapViewport(3);
  const points = zoom < 13
    ? (lgaCenters ?? lgas).map(({ name, center }) => ({ id: name, center, score: lgaAggregate(communities.filter((item) => item.area === name), selected).score }))
    : communities.filter((community) => bounds.contains([community.latitude, community.longitude])).map((community) => ({ id: community.id, center: [community.latitude, community.longitude] as [number, number], score: preferenceAggregate(community, selected).score }));
  const zoomScale = 2 ** (zoom - 13);
  const blendBlur = Math.max(1, Math.min(12, 5 * zoomScale));
  useEffect(() => {
    const pane = map.getPane("score-glows");
    if (pane) pane.style.filter = `blur(${blendBlur}px)`;
  }, [map, blendBlur]);
  return <Pane name="score-glows" style={{ zIndex: 350, pointerEvents: "none", opacity: 0.75 }}>
    {points.filter((point) => point.score !== null).map((point) => {
      const score = point.score ?? 0;
      const center = score >= 90 ? "rgba(245, 41, 20, .95)" : score >= 75 ? "rgba(255, 135, 24, .9)" : score >= 50 ? "rgba(255, 221, 42, .84)" : score >= 25 ? "rgba(40, 226, 204, .75)" : "rgba(69, 166, 239, .66)";
      const inner = score >= 75 ? "rgba(255, 225, 35, .8)" : score >= 50 ? "rgba(45, 224, 198, .72)" : "rgba(67, 205, 236, .55)";
      const diameter = Math.max(4, Math.min(1800, Math.round((90 + score * 1.4) * zoomScale)));
      const opacity = ((0.4 + score * 0.006) * (score < 50 ? 0.9 : 1)).toFixed(2);
      const icon = divIcon({ className: styles.scoreGlow, iconSize: [diameter, diameter], iconAnchor: [diameter / 2, diameter / 2], html: `<span style="width:${diameter}px;height:${diameter}px;opacity:${opacity};background: radial-gradient(circle, ${center} 0%, ${center} 9%, ${inner} 23%, rgba(50, 212, 229, .45) 42%, rgba(91, 145, 235, .22) 61%, rgba(91, 145, 235, 0) 76%)"></span>` });
      return <Marker key={point.id} position={point.center} icon={icon} interactive={false} keyboard={false} />;
    })}
  </Pane>;
}
