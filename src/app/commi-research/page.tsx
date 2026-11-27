"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BackButton from "@/components/maps/BackButton";
import { useEffect, useRef, useState } from "react";
import useMapPreviewCommunities from "@/components/maps/useMapPreviewCommunities";
import IncrementalList from "@/components/IncrementalList";
import ResearchEditor from "@/components/maps/ResearchEditor";
import ResearchNav from "@/components/maps/ResearchNav";
import useMapInteraction from "@/components/maps/useMapInteraction";
import LocationNameForm from "@/components/maps/LocationNameForm";
import { createClient } from "@/lib/supabase/client";
import { syncUserData } from "@/components/UserDataSync";
import styles from "./contribute.module.css";

const ResearchMap = dynamic(() => import("@/components/maps/ResearchMap"), { ssr: false, loading: () => <div className={styles.mapLoading}>Loading map…</div> });

export default function ContributePage() {
  const router = useRouter();
  const { communities, error: communitiesError } = useMapPreviewCommunities();
  const [id, setId] = useState("");
  const [state, setState] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [accuracy, setAccuracy] = useState(0);
  const [adjustingLocation, setAdjustingLocation] = useState(false);
  const [manualLocation, setManualLocation] = useState(false);
  const [locationState, setLocationState] = useState("");
  const [locationLga, setLocationLga] = useState("");
  const [locationDraft, setLocationDraft] = useState<{ scores: Record<string, number>; review: string } | null>(null);
  const [naming, setNaming] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [locationResult, setLocationResult] = useState("");
  const [locating, setLocating] = useState(false);
  const [choosingArea, setChoosingArea] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const locationRequest = useRef(0);
  const locationTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { mapContainer, active: mapInteractive, setActive: setMapInteractive } = useMapInteraction();
  const editorRef = useRef<HTMLElement>(null);
  useEffect(() => { const request = locationRequest; const timeout = locationTimeout; return () => { request.current++; if (timeout.current) clearTimeout(timeout.current); }; }, []);
  const selected = communities.find((item) => item.id === id);
  const available = state ? communities.filter((item) => (item.state ?? "Lagos") === state) : communities;
  const options = available.filter((item) => `${item.name} ${item.area} ${(item.aliases ?? []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name));
  useEffect(() => {
    const communityId = new URLSearchParams(window.location.search).get("community");
    if (!communityId || !communities.some((item) => item.id === communityId)) return;
    Promise.resolve().then(() => { setState(communities.find((item) => item.id === communityId)?.state ?? "Lagos"); setId(communityId); setEditing(true); window.history.replaceState(null, "", window.location.pathname); });
  }, [communities]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("resume") !== "location") return;
    Promise.resolve().then(() => { setLocationMessage("Tap Rate my location again to continue your draft."); window.history.replaceState(null, "", window.location.pathname); });
  }, []);
  useEffect(() => {
    if (editing && (selected || position)) editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editing, selected, position]);
  function selectState(name: string) { locationRequest.current++; setLocating(false); setPosition(null); setAdjustingLocation(false); setLocationMessage(""); setLocationResult(""); setNaming(false); setState(name); setId(""); setQuery(""); setEditing(false); }
  function selectCommunity(communityId: string) { locationRequest.current++; setLocating(false); setPosition(null); setAdjustingLocation(false); setLocationMessage(""); setLocationResult(""); setNaming(false); setId(communityId); setState(communities.find((item) => item.id === communityId)?.state ?? "Lagos"); setQuery(""); setEditing(false); }
  async function confirmPosition(point: [number, number], measuredAccuracy: number, manual: boolean, request: number) {
    setLocating(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const { data, error } = await createClient().rpc("resolve_location_lga", { p_lat: point[0], p_lng: point[1] }).abortSignal(controller.signal);
      if (error || !data?.[0]?.state || !data?.[0]?.area) throw error ?? new Error("Location not found");
      if (request !== locationRequest.current) return;
      setPosition(point); setAccuracy(measuredAccuracy); setManualLocation(manual); setAdjustingLocation(false); setLocationState(data[0].state); setLocationLga(data[0].area); setState(""); setId(""); setQuery(""); setNaming(false); setLocationResult(""); setEditing(true); setMapInteractive(true); setLocationMessage("");
    } catch {
      if (request === locationRequest.current) setLocationMessage("Could not identify your local government. Check your connection or try again away from a boundary.");
    } finally { window.clearTimeout(timeout); if (request === locationRequest.current) setLocating(false); }
  }
  function locate() {
    setChoosingArea(false);
    if (!navigator.geolocation) { setLocationMessage("Location is unavailable on this device."); return; }
    const request = ++locationRequest.current;
    if (locationTimeout.current) clearTimeout(locationTimeout.current);
    setLocating(true); setLocationMessage(""); setLocationResult(""); setEditing(false); setAdjustingLocation(false); setNaming(false);
    locationTimeout.current = setTimeout(() => {
      if (request !== locationRequest.current) return;
      locationRequest.current++;
      locationTimeout.current = null;
      setLocating(false);
      setLocationMessage("Could not find your location in time. Check location access and try again.");
    }, 25000);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;
        if (locationTimeout.current) clearTimeout(locationTimeout.current);
        locationTimeout.current = null;
        const point: [number, number] = [coords.latitude, coords.longitude];
        const measured = Number.isFinite(coords.accuracy) && coords.accuracy >= 0 ? coords.accuracy : 100000;
        if (measured > 150) {
          setPosition(point); setAccuracy(measured); setAdjustingLocation(true); setState(""); setId(""); setQuery(""); setNaming(false); setLocationResult(""); setEditing(false); setLocating(false); setMapInteractive(true); setLocationMessage("Your location is approximate. Move the pin to your area, then confirm.");
          requestAnimationFrame(() => mapContainer.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
          return;
        }
        void confirmPosition(point, measured, false, request);
      },
      (error) => { if (request !== locationRequest.current) return; if (locationTimeout.current) clearTimeout(locationTimeout.current); locationTimeout.current = null; setLocating(false); setLocationMessage(error.code === error.PERMISSION_DENIED ? "Allow location access to find your position." : "Could not find your location. Please try again."); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 },
    );
  }
  function openEditor(communityId: string) { setId(communityId); setEditing(true); requestAnimationFrame(() => { editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); editorRef.current?.focus({ preventScroll: true }); }); }
  async function prepareLocation(scores: Record<string, number>, review: string) {
    if (preparing) return;
    setPreparing(true); setLocationMessage("");
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const deadline = new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Account check timed out")), 10000); });
      const { data, error } = await Promise.race([createClient().auth.getUser(), deadline]);
      if (error && error.name !== "AuthSessionMissingError") throw error;
      if (!data.user) { router.push(`/login?next=${encodeURIComponent("/commi-research?resume=location")}`); return; }
      setLocationDraft({ scores, review }); setNaming(true);
      window.setTimeout(() => document.getElementById("location-name-title")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch { setLocationMessage("Could not check your account. Please try again."); }
    finally { if (timeout) clearTimeout(timeout); setPreparing(false); }
  }

  return <main className={styles.page}>
    <div className={styles.coverageNotice}>Commi is starting in Southwest Nigeria. More states are coming soon.</div>
    <header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/map/lagos">Explore map <ArrowUpRight /></Link><BackButton /><ResearchNav /></div></header>
    <div className={styles.content}>
      <div className={styles.researchTitleRow}><div className={styles.eyebrow}>COMMI RESEARCH</div><Link className={styles.reviewResearchLink} href="/commi-research/reviews">Review research <ArrowUpRight /></Link></div>
      <h1>Help us know your area<span>.</span></h1>
      <section className={styles.researchMapSection} aria-label="Choose a community">
        {communitiesError && <p role="alert" className={styles.selectedPlace}>{communitiesError}</p>}
        <div className={styles.locationControls}><button type="button" className={styles.rateAreaButton} onClick={() => { locationRequest.current++; setLocating(false); setPosition(null); setId(""); setAdjustingLocation(false); setEditing(false); setNaming(false); setLocationMessage(""); setLocationResult(""); setChoosingArea(true); setMapInteractive(true); mapContainer.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Rate an area <span aria-hidden="true"><ArrowUpRight /></span></button><button type="button" className={styles.locateButton} disabled={locating} onClick={locate}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /></svg>{locating ? "Finding location…" : "Rate my location"}</button></div>
        {locationMessage && <p className={styles.locationMessage} role="status">{locationMessage}</p>}
        {locationResult && <p className={styles.locationMessage} role="status">{locationResult} <Link href="/commi-research/submissions">My research <ArrowUpRight /></Link></p>}
        <div className={styles.searchWrap}><label className={styles.field}>Search communities<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by community or local government" /></label>{query.trim() && <div className={styles.suggestions}><IncrementalList key={query + state} items={options}>{(visible) => visible.map((item) => <button type="button" key={item.id} onClick={() => selectCommunity(item.id)}><strong>{item.name}</strong><span>{item.area}, {item.state ?? "Lagos"}</span></button>)}</IncrementalList>{!options.length && <p>No communities found.</p>}</div>}</div>
        {selected && <p className={styles.selectedPlace}>Selected: <strong>{selected.name} · {selected.area}</strong></p>}
        {choosingArea && !selected && <p className={styles.mapHint} role="status">{state ? "Select a community on the map. Zoom in to see more." : "Select a state on the map to see its communities."}</p>}
        <div ref={mapContainer} className={styles.mapInteraction}>
          <div inert={!mapInteractive}><ResearchMap communities={available} state={state} selected={id} position={position} adjusting={adjustingLocation} showCommunityNames={choosingArea} onPositionChange={(point) => { locationRequest.current++; setLocating(false); setPosition(point); }} onState={selectState} onSelect={selectCommunity} onRate={(community) => openEditor(community.id)} /></div>
          {!mapInteractive && <button type="button" className={styles.mapInteractionOverlay} onClick={() => setMapInteractive(true)}><span>Click to interact with the map</span></button>}
        </div>
        {adjustingLocation && position && <button type="button" className={styles.confirmLocation} disabled={locating} onClick={() => { const request = ++locationRequest.current; void confirmPosition(position, accuracy, true, request); }}>{locating ? "Checking location…" : "Confirm location"}</button>}
        <p className={styles.mapPrivacy}>Your precise location isn’t saved. We store an approximate location when you submit research.</p>
        <p className={styles.mapCredit}>State boundaries: <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener noreferrer">geoBoundaries / GRID3</a> · CC BY 4.0</p>
      </section>
      {editing && selected && <section ref={editorRef} tabIndex={-1} className={styles.editorSection} aria-label={`Rate ${selected.name}`}><ResearchEditor key={selected.id} community={selected} /></section>}
      {editing && position && !selected && <section ref={editorRef} tabIndex={-1} className={styles.editorSection} aria-label="Rate your location">
        <div hidden={naming}><ResearchEditor key="current-location" community={{ id: "current-location", name: "your location", area: "", state: locationState, latitude: position[0], longitude: position[1], status: "draft", scores: {}, source: "", updated: "", dataKind: "research", published: false }} onPrepared={(scores, review) => void prepareLocation(scores, review)} /></div>
        {preparing && <p role="status">Checking your account…</p>}
        {locationMessage && <p className={styles.locationError} role="alert">{locationMessage}</p>}
        {naming && locationDraft && <LocationNameForm position={position} accuracy={accuracy} manualLocation={manualLocation} state={locationState} lga={locationLga} scores={locationDraft.scores} review={locationDraft.review} onBack={() => setNaming(false)} onComplete={(result) => {
          syncUserData("commi:research-draft:current-location", null);
          try { localStorage.removeItem("commi:research-draft:current-location"); sessionStorage.removeItem("commi:research-draft:current-location"); } catch { /* Submission is already saved. */ }
          window.dispatchEvent(new Event("commi-community-data-changed"));
          setNaming(false); setEditing(false); setLocationDraft(null); setLocationResult(result.submission_status === "approved" ? `${result.community_name}: research published.` : `${result.community_name}: research submitted for review.`);
        }} />}
      </section>}
    </div>
  </main>;
}
