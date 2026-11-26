"use client";

import { useState } from "react";
import { divIcon } from "leaflet";
import { Marker, Popup, useMapEvents } from "react-leaflet";
import { lagosLgas } from "@/lib/lagos-lgas";
import lagosPlaces from "@/data/lagos-places.json";
import { demoWorkspace } from "@/lib/admin-demo";
import { preferences } from "@/lib/preferences";
import type { Community } from "@/lib/admin";
import styles from "@/app/map/[location]/map.module.css";

const communities = demoWorkspace.publishedCommunities;
const groups = lagosLgas.flatMap(([name, reference]) => {
  const place = lagosPlaces.places.find((item) => item.name.toLowerCase() === reference.toLowerCase());
  if (!place) return [];
  return [{ name, members: communities.filter((item) => item.area === name), center: [place.center[0], place.center[1]] as [number, number] }];
});


function Scores({ members, selected, showCoverage = false }: { members: Community[]; selected: string[]; showCoverage?: boolean }) {
  const factors = preferences.filter(({ id }) => !selected.length || selected.includes(id));
  const available = factors.flatMap((factor) => {
    const values = members.map((item) => item.scores[factor.id]).filter((value): value is number => value != null);
    return values.length ? [{ ...factor, score: Math.round(values.reduce((a, b) => a + b, 0) / values.length), count: values.length }] : [];
  });
  return <>{available.length ? <ul className={styles.areaScores}>{available.map(({ id, label, score, count }) => <li key={id}><span>{label}</span><strong>{score}/100</strong>{showCoverage && <small>{count} {count === 1 ? "community" : "communities"} with data</small>}</li>)}</ul> : <p>No data for the selected preferences.</p>}</>;
}

export default function AreaLabels({ selected }: { selected: string[] }) {
  const [zoom, setZoom] = useState(12);
  const [bounds, setBounds] = useState<ReturnType<import("leaflet").Map["getBounds"]> | null>(null);
  const map = useMapEvents({
    zoomend: () => { setZoom(map.getZoom()); setBounds(map.getBounds()); },
    moveend: () => setBounds(map.getBounds()),
  });
  const known = new Set(communities.map((community) => community.name.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const places = zoom >= 14 && bounds ? lagosPlaces.places.filter((place) =>
    ["suburb", "neighbourhood", "town", "village"].includes(place.type) &&
    bounds.contains([place.center[0], place.center[1]]) &&
    !known.has(place.name.toLowerCase().replace(/[^a-z0-9]/g, ""))
  ) : [];
  const icon = (name: string, kind: "lga" | "community") => divIcon({ className: kind === "lga" ? styles.lgaLabel : styles.communityLabel, html: `<span>${name.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char] ?? char)}</span>`, iconSize: [1, 1] });
  return zoom < 13 ? <>{groups.map((group) => <Marker key={group.name} position={group.center} icon={icon(group.name, "lga")} title={`${group.name} local government`}><Popup><div className={styles.areaPopup}><h2>{group.name}</h2><p>Local government · Approximate label location</p>{group.members.length ? <><p>Sample average of communities with data.</p><Scores members={group.members} selected={selected} showCoverage /></> : <p>No community data yet.</p>}</div></Popup></Marker>)}</> : <>
    {communities.map((community) => <Marker key={community.id} position={[community.latitude, community.longitude]} icon={icon(community.name, "community")} title={community.name}><Popup><div className={styles.areaPopup}><h2>{community.name}</h2><p>{community.area} · Sample data</p><Scores members={[community]} selected={selected} /><p>Source: {community.source} · {community.updated}</p></div></Popup></Marker>)}
    {places.map((place) => <Marker key={place.id} position={[place.center[0], place.center[1]]} icon={icon(place.name, "community")} title={place.name}><Popup><div className={styles.areaPopup}><h2>{place.name}</h2><p>Place name from OpenStreetMap</p><p>No community research data yet.</p></div></Popup></Marker>)}
  </>;
}
