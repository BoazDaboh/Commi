"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import BackButton from "@/components/maps/BackButton";
import ClientNav from "@/components/maps/ClientNav";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import IncrementalList from "@/components/IncrementalList";
import { useSavedPlaces } from "@/lib/useSavedPlaces";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import styles from "../commi-research/contribute.module.css";

export default function BookmarksPage() {
  const { all: preferences } = usePreferenceCatalog();
  const router = useRouter();
  const { places: bookmarks, userId, loading, error, toggle } = useSavedPlaces();
  useEffect(() => { if (!loading && !userId && !error) router.replace("/login?next=%2Fbookmarks"); }, [loading, userId, error, router]);
  return <main className={styles.page}><header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/map/lagos">Explore map <ArrowUpRight /></Link><BackButton /><ClientNav /></div></header>
    <div className={styles.content}><h1 className={styles.savedHeading}><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" /></svg>Saved places</h1>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading…</p> : userId && (bookmarks.length ? <div className={styles.savedList}><IncrementalList items={bookmarks}>{(visible) => visible.map((item) => <article className={styles.savedRow} key={item.key}><Link href={`/map/${(item.state ?? "Lagos").toLowerCase()}?saved=${encodeURIComponent(item.key)}`}><strong>{item.name}</strong><span>{item.area}, {item.state ?? "Lagos"}</span><small>{item.preferences.length ? item.preferences.map((id) => preferences.find((p) => p.id === id)?.label ?? id).join(" · ") : "No preferences selected"}</small></Link><button type="button" aria-label={`Remove saved ${item.name}`} onClick={() => void toggle(item)}>Clear</button></article>)}</IncrementalList></div> : <div className={styles.empty}><strong>No saved communities yet.</strong><Link href="/map/lagos">Explore the map →</Link></div>)}
    </div></main>;
}
