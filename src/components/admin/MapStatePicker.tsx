"use client";

import Link from "next/link";
import shapes from "@/data/southwest-state-shapes.json";
import { useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import styles from "./admin.module.css";

export default function MapStatePicker() {
  const { communities } = useAdmin();
  const ordered = [...shapes].sort((a, b) => a.name === "Lagos" ? -1 : b.name === "Lagos" ? 1 : a.name.localeCompare(b.name));
  function content(state: (typeof shapes)[number]) {
    const count = communities.filter((item) => (item.state ?? "Lagos") === state.name).length;
    const available = count > 0;
    return <><div className={styles.stateMapVisual}><svg viewBox="0 0 200 140" aria-hidden="true"><path d={state.path} fillRule="evenodd" /></svg></div><div className={styles.stateMapDetails}><div><h2>{state.name}</h2><p>{available ? `${count} communities` : "Map data coming later"}</p></div>{available ? <AdminIcon name="arrow" size={18} /> : <span className={styles.stateMapSoon}>Not available</span>}</div></>;
  }
  return <><div className={styles.pageHeading}><div><div className={styles.eyebrow}><span className={styles.locationDot} />MAP DATA</div><h1>Select a state</h1></div></div><div className={styles.stateMapGrid}>{ordered.map((state) => communities.some((item) => (item.state ?? "Lagos") === state.name) ? <Link href={`/admin/map-data/${state.name.toLowerCase()}`} className={`${styles.stateMapCard} ${styles.stateMapActive}`} key={state.name}>{content(state)}</Link> : <div className={styles.stateMapCard} key={state.name}>{content(state)}</div>)}</div><p className={styles.stateMapAttribution}>State boundary shapes: <a href="https://grid3.org/geospatial-data-nigeria" target="_blank" rel="noopener noreferrer">GRID3 Nigeria</a>. Shapes are simplified for display.</p></>;
}
