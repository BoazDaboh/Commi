"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import styles from "@/app/commi-research/contribute.module.css";
import useSheetDrag from "./useSheetDrag";

type Candidate = { community_id: string; community_name: string; area: string; state: string; suggested_name: string; votes: number; distance_m: number; within_300m: boolean };
type Result = { community_name: string; submission_status: string; legacy_locked: boolean; name_votes: number };

export default function LocationNameForm({ position, accuracy, manualLocation, state, lga, scores, review, onBack, onComplete }: {
  position: [number, number]; accuracy: number; manualLocation: boolean; state: string; lga: string; scores: Record<string, number>; review: string;
  onBack: () => void; onComplete: (result: Result) => void;
}) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [communityId, setCommunityId] = useState("");
  const [suggestedName, setSuggestedName] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const handleDrag = useSheetDrag(dialog, onBack, busy);
  useEffect(() => { const node = dialog.current; if (node && !node.open) node.showModal(); }, []);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    const [lat, lng] = position;
    void Promise.resolve().then(async () => {
      try {
        const { data, error: failure } = await createClient().rpc("nearby_community_names", { p_lat: lat, p_lng: lng, p_state: state }).abortSignal(controller.signal);
        if (failure) throw failure;
        if (live) { setCandidates((data ?? []) as Candidate[]); setLoadFailed(false); setError(""); }
      } catch { if (live) { setLoadFailed(true); setError("Could not load nearby areas. Please try again."); } }
      finally { window.clearTimeout(timeout); if (live) setLoading(false); }
    });
    return () => { live = false; window.clearTimeout(timeout); controller.abort(); };
  }, [position, state, revision]);
  const nearby = useMemo(() => Array.from(new Map(candidates.filter((item) => item.within_300m).map((item) => [item.community_id, item])).values()), [candidates]);
  const selected = nearby.find((item) => item.community_id === communityId);
  const suggestions = [...candidates].sort((a, b) => b.votes - a.votes || a.distance_m - b.distance_m).filter((item, index, all) => all.findIndex((other) => other.suggested_name.toLocaleLowerCase() === item.suggested_name.toLocaleLowerCase()) === index);
  const name = newName.trim() || suggestedName;
  async function submit() {
    if (busy || loading || loadFailed || alreadyRated) return;
    if (nearby.length && !selected) { setError("Select the community that matches your location."); return; }
    if (name.length < 2) { setError("Select a suggested name or enter a new one."); return; }
    setBusy(true); setError("");
    try {
      const { data, error: failure } = await createClient().rpc("submit_manual_location_research", {
        p_lat: position[0], p_lng: position[1], p_accuracy: accuracy, p_state: selected?.state ?? state,
        p_area: "", p_name: name, p_community: selected?.community_id ?? null, p_scores: scores, p_review: review, p_manual: manualLocation,
      });
      if (failure) throw failure;
      onComplete(data as Result);
    } catch (failure) {
      const message = failure && typeof failure === "object" && "message" in failure ? String(failure.message) : "";
      if (message.includes("ALREADY_RATED_NEARBY")) setAlreadyRated(true);
      else setError(message.includes("already exists") ? "A community was added nearby. Go back and try again." : "Could not submit your research. Please try again.");
    } finally { setBusy(false); }
  }
  return createPortal(<dialog ref={dialog} className={styles.locationNaming} aria-labelledby="location-name-title" autoFocus onCancel={(event) => { event.preventDefault(); if (!busy) onBack(); }}>
    <div className={styles.locationNamingContent}>
    <span className={styles.locationNamingHandle} aria-hidden="true" {...handleDrag} />
    <div className={styles.locationNamingHeader}><h2 id="location-name-title">Name your area</h2><button type="button" aria-label="Close" disabled={busy} onClick={onBack}><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
    {!loading && <label className={`${styles.field} ${styles.locationNewName}`}><strong>Enter your <em>area name</em> if it’s not suggested</strong><span>Optional</span><input value={newName} onChange={(event) => { setNewName(event.target.value); if (event.target.value.trim()) setSuggestedName(""); setError(""); }} maxLength={100} placeholder="Enter new name" /></label>}
    <div className={styles.locationNamingBody}>
    {loading ? <p role="status">Finding nearby areas…</p> : <>
      {nearby.length > 0 && <fieldset className={styles.nearbyChoices}><legend>Is this your community?</legend>{nearby.map((item) => <label key={item.community_id}><input type="radio" name="nearby-community" value={item.community_id} disabled={item.area !== lga || item.state !== state} checked={communityId === item.community_id} onChange={() => { setCommunityId(item.community_id); setSuggestedName(item.community_name); setError(""); }} /><span><strong>{item.community_name}</strong><small>{item.area}, {item.state} · about {item.distance_m} m away{item.area !== lga || item.state !== state ? " · Different local government" : ""}</small></span></label>)}<Link href="/#feedback">A different community? Report it <ArrowUpRight /></Link></fieldset>}
      {(!nearby.length || selected) && <>
        {suggestions.length > 0 && <div className={styles.locationSuggested}><h3>Suggested nearby names</h3><div className={styles.locationSuggestions} aria-label="Suggested nearby names">{suggestions.slice(0, 20).map((item, index) => <button type="button" className={index === 0 ? styles.locationSuggestionFirst : undefined} aria-pressed={suggestedName === item.suggested_name && !newName.trim()} key={`${item.community_id}:${item.suggested_name}`} onClick={() => { setSuggestedName(item.suggested_name); setNewName(""); setError(""); }}><span>{item.suggested_name}<small>{item.distance_m >= 1000 ? `${(item.distance_m / 1000).toFixed(1)} km` : `${item.distance_m} m`} away</small></span>{suggestedName === item.suggested_name && !newName.trim() && <strong aria-label="Selected">✓</strong>}</button>)}</div></div>}
        <p className={styles.locationPrivacy}>The community’s approximate location will appear on the map.</p>
      </>}
    </>}
    {error && <p className={styles.locationError} role="alert">{error}</p>}
    {alreadyRated && <p className={styles.alreadyRated} role="alert">You’ve already rated within 500 m of this area. <Link href="/commi-research/submissions">My research <ArrowUpRight /></Link></p>}
    {loadFailed && <button type="button" className={styles.locationRetry} onClick={() => { setLoading(true); setError(""); setRevision((value) => value + 1); }}>Retry</button>}
    </div>
    <div className={styles.locationNamingActions}><button type="button" onClick={onBack} disabled={busy}>Back</button><button type="button" onClick={() => void submit()} disabled={busy || loading || loadFailed || alreadyRated || (nearby.length > 0 && !selected)}>{busy ? "Submitting…" : "Submit research"}</button></div>
    </div>
  </dialog>, document.body);
}
