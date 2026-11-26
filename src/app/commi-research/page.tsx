"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import useMapPreviewCommunities from "@/components/maps/useMapPreviewCommunities";
import IncrementalList from "@/components/IncrementalList";
import ResearchEditor from "@/components/maps/ResearchEditor";
import ResearchNav from "@/components/maps/ResearchNav";
import styles from "./contribute.module.css";

const ResearchMap = dynamic(() => import("@/components/maps/ResearchMap"), { ssr: false, loading: () => <div className={styles.mapLoading}>Loading map…</div> });

export default function ContributePage() {
  const communities = useMapPreviewCommunities();
  const [id, setId] = useState("");
  const [state, setState] = useState("");
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [mapInteractive, setMapInteractive] = useState(false);
  const editorRef = useRef<HTMLElement>(null);
  const selected = communities.find((item) => item.id === id);
  const available = state && state !== "Lagos" ? [] : communities;
  const options = available.filter((item) => `${item.name} ${item.area}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name));
  function selectState(name: string) { setState(name); setId(""); setQuery(""); setPickerOpen(false); setEditing(false); }
  function selectCommunity(communityId: string) { setId(communityId); setState("Lagos"); setQuery(""); setPickerOpen(false); setEditing(false); }
  function openEditor(communityId: string) { setId(communityId); setEditing(true); requestAnimationFrame(() => { editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); editorRef.current?.focus({ preventScroll: true }); }); }

  return <main className={styles.page}>
    <div className={styles.coverageNotice}>Commi is starting in Southwest Nigeria. More states are coming soon.</div>
    <header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/commi-research/reviews">Rate other research ↗</Link><Link className={`${styles.back} ${styles.desktopNav}`} href="/map/lagos">Explore map ↗</Link><ResearchNav /></div></header>
    <div className={styles.content}>
      <div className={styles.eyebrow}>COMMI RESEARCH</div>
      <h1>Help us know your area<span>.</span></h1>
      <section className={styles.researchMapSection} aria-label="Choose a community">
        <div className={styles.searchWrap}><label className={styles.field}>Search communities<input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPickerOpen(false); }} placeholder="Search by community or local government" /></label>{query.trim() && <div className={styles.suggestions}><IncrementalList key={query + state} items={options}>{(visible) => visible.map((item) => <button type="button" key={item.id} onClick={() => selectCommunity(item.id)}><strong>{item.name}</strong><span>{item.area}, Lagos</span></button>)}</IncrementalList>{!options.length && <p>No communities found.</p>}</div>}</div>
        <div className={styles.mapHeader}><strong>{state ? `${state} State` : "Select your state"}</strong>{state && <button type="button" onClick={() => selectState("")}>All states</button>}</div>
        <div className={styles.stateButtons}>{["Lagos", "Ogun", "Oyo", "Osun", "Ondo", "Ekiti"].map((name) => <button type="button" key={name} aria-pressed={state === name} onClick={() => selectState(name)}>{name}</button>)}</div>
        {state && <div className={styles.communityPicker}><button type="button" className={styles.communityPickerButton} aria-expanded={pickerOpen} aria-controls="research-community-options" onClick={() => { setQuery(""); setPickerOpen(!pickerOpen); }}>{selected ? `${selected.name} · ${selected.area}` : "Select a community"}<span aria-hidden="true">⌄</span></button>{pickerOpen && <div id="research-community-options" className={styles.communityPickerList}>{available.length ? <IncrementalList items={[...available].sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name))}>{(visible) => visible.map((item) => <button type="button" key={item.id} onClick={() => selectCommunity(item.id)}><strong>{item.name}</strong><span>{item.area}</span></button>)}</IncrementalList> : <p>No communities available yet.</p>}</div>}</div>}
        {state && state !== "Lagos" && <p className={styles.selectedPlace}>Community data for {state} is not available yet.</p>}
        {selected && <p className={styles.selectedPlace}>Selected: <strong>{selected.name} · {selected.area}</strong></p>}
        <div className={styles.mapInteraction}>
          <div inert={!mapInteractive}><ResearchMap communities={communities} state={state} selected={id} onState={selectState} onSelect={selectCommunity} onRate={(community) => openEditor(community.id)} /></div>
          {!mapInteractive ? <button type="button" className={styles.mapInteractionOverlay} onClick={() => setMapInteractive(true)}><span>Click to interact with the map</span></button> : <button type="button" className={styles.mapInteractionDone} onClick={() => setMapInteractive(false)}>Done with map</button>}
        </div>
        <p className={styles.mapCredit}>State boundaries: <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">geoBoundaries / GRID3</a> · CC BY 4.0</p>
      </section>
      {editing && selected && <section ref={editorRef} tabIndex={-1} className={styles.editorSection} aria-label={`Rate ${selected.name}`}><ResearchEditor key={selected.id} community={selected} /></section>}
    </div>
  </main>;
}
