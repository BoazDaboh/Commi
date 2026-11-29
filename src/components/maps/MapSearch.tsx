"use client";

import { useState, type FormEvent } from "react";
import type { Community } from "@/lib/admin";
import type { MapLocation, MapView } from "@/lib/locations";
import { findMapView, placeSuggestions } from "@/lib/place-search";
import styles from "@/app/map/[location]/map.module.css";

export default function MapSearch({
  location,
  onSelect,
  communities,
}: {
  location: MapLocation;
  onSelect: (view: MapView) => void;
  communities: Community[];
}) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const place = communities.find((item) => [item.name, ...(item.aliases ?? [])].some((name) => name.toLocaleLowerCase() === query.trim().toLocaleLowerCase()));
    const view = findMapView(query, location) ?? (place ? { name: place.name, center: [place.latitude, place.longitude] as [number, number], zoom: 14 } : undefined);
    if (!view) {
      setError(`No matching place in ${location.name}.`);
      return;
    }
    setError("");
    onSelect(view);
  }

  return (
    <div className={styles.search}>
      <form onSubmit={search} role="search" aria-label="Find a place">
        <label htmlFor="map-search" className={styles.srOnly}>
          State or place
        </label>
        <input
          id="map-search"
          type="search"
          value={query}
          placeholder={`Search within ${location.name.replace(" State", "")}`}
          required
          maxLength={80}
          aria-describedby="map-search-status"
          onChange={(event) => {
            setQuery(event.target.value);
            setError("");
          }}
        />
        <button type="submit" aria-label="Search map">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
        </button>
      </form>
      {query.trim() && <div className={styles.mapSearchSuggestions}>{[...new Set([...(location.slug === "lagos" ? placeSuggestions(query) : []), ...communities.flatMap((item) => [item.name, ...(item.aliases ?? [])]).filter((name) => name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)])].slice(0, 8).map((name) => <button type="button" key={name} onClick={() => { const community = communities.find((item) => [item.name, ...(item.aliases ?? [])].some((alias) => alias.toLowerCase() === name.toLowerCase())); const target = findMapView(name, location) ?? (community ? { name: community.name, center: [community.latitude, community.longitude] as [number, number], zoom: 14 } : undefined); if (target) onSelect(target); }}>{name}</button>)}</div>}
      <p id="map-search-status" className={styles.searchError} role="status">
        {error}
      </p>
    </div>
  );
}
