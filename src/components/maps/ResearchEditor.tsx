"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminIcon from "@/components/admin/AdminIcon";
import { preferenceCategories } from "@/lib/preference-categories";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import { stageUserData, syncUserData, useUserData } from "@/components/UserDataSync";
import type { Community } from "@/lib/admin";
import styles from "@/components/admin/admin.module.css";
import researchStyles from "@/app/commi-research/contribute.module.css";
import { createClient } from "@/lib/supabase/client";

const choices = [{ value: 0, label: "Very poor" }, { value: 25, label: "Poor" }, { value: 50, label: "Fair" }, { value: 75, label: "Good" }, { value: 100, label: "Excellent" }];

export default function ResearchEditor({ community, onPrepared }: { community: Community; onPrepared?: (scores: Record<string, number>, review: string) => void }) {
  const { enabled: preferences } = usePreferenceCatalog();
  const { ready: userDataReady } = useUserData();
  const router = useRouter();
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [review, setReview] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const draftKey = `commi:research-draft:${community.id}`;
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDraft = useRef<{ scores: Record<string, number | null>; review: string } | null>(null);
  const editedDraft = useRef(false);
  const latestDraft = useRef<{ scores: Record<string, number | null>; review: string } | null>(null);
  function saveDraft(nextScores: Record<string, number | null>, nextReview: string) {
    const value = { scores: nextScores, review: nextReview };
    editedDraft.current = true;
    latestDraft.current = value;
    pendingDraft.current = value;
    stageUserData(draftKey, value);
    try { localStorage.setItem(draftKey, JSON.stringify(value)); } catch { /* Keep the current form usable. */ }
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => { syncUserData(draftKey, value); pendingDraft.current = null; }, 500);
  }
  useEffect(() => {
    if (!userDataReady) return;
    if (editedDraft.current) {
      if (latestDraft.current) syncUserData(draftKey, latestDraft.current);
      return;
    }
    try {
      const raw = localStorage.getItem(draftKey) ?? sessionStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw);
      Promise.resolve().then(() => { if (editedDraft.current) return; if (draft.scores && typeof draft.scores === "object") setScores(draft.scores); if (typeof draft.review === "string") setReview(draft.review); });
    } catch { /* Ignore invalid drafts. */ }
  }, [draftKey, userDataReady]);
  useEffect(() => () => { if (draftTimer.current) clearTimeout(draftTimer.current); if (pendingDraft.current) syncUserData(draftKey, pendingDraft.current); }, [draftKey]);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      if (live) setAlreadyRated(false);
      try {
        const client = createClient();
        const { data } = await client.auth.getUser();
        if (!data.user) return;
        const { data: nearby, error } = await client.rpc("check_nearby_research", { p_lat: community.latitude, p_lng: community.longitude }).abortSignal(controller.signal);
        if (!error && live) setAlreadyRated(Boolean(nearby));
      } catch { /* The database still checks when research is submitted. */ }
    });
    return () => { live = false; controller.abort(); };
  }, [community.id, community.latitude, community.longitude]);
  async function submit() {
    if (busy || submitted || alreadyRated) return;
    const rated = Object.fromEntries(Object.entries(scores).filter((entry): entry is [string, number] => entry[1] !== null && preferences.some((preference) => preference.id === entry[0])));
    if (!Object.keys(rated).length) { setMessage("Add at least one rating."); return; }
    if (onPrepared) {
      if (draftTimer.current) clearTimeout(draftTimer.current);
      if (pendingDraft.current) syncUserData(draftKey, pendingDraft.current);
      pendingDraft.current = null;
      onPrepared(rated, review.trim());
      return;
    }
    setBusy(true); setMessage("");
    try {
      const client = createClient();
      const { data, error: authError } = await client.auth.getUser();
      if (authError && authError.name !== "AuthSessionMissingError") throw authError;
      if (!data.user) {
        try { sessionStorage.setItem(draftKey, JSON.stringify({ scores, review })); } catch { setMessage("Log in before submitting. Your draft could not be saved on this device."); return; }
        router.push(`/login?next=${encodeURIComponent(`/commi-research?community=${community.id}`)}`);
        return;
      }
      const { error } = await client.from("research_submissions").insert({ user_id: data.user.id, community_ref: community.id, community_name: community.name, local_government: community.area, state: community.state ?? "Lagos", scores: rated, review: review.trim() });
      if (error) throw error;
      if (draftTimer.current) clearTimeout(draftTimer.current);
      latestDraft.current = null;
      pendingDraft.current = null; syncUserData(draftKey, null);
      try { sessionStorage.removeItem(draftKey); localStorage.removeItem(draftKey); } catch { /* Submission is already saved. */ }
      setSubmitted(true); setMessage("Submitted for review.");
    } catch (error) {
      const detail = error && typeof error === "object" && "message" in error ? String(error.message) : "";
      if (detail.includes("ALREADY_RATED_NEARBY")) setAlreadyRated(true);
      else setMessage("Could not submit your research. Please try again.");
    }
    finally { setBusy(false); }
  }
  return <div className={`${researchStyles.researchEditor} ${styles.comparisonSurface}`}>
    <div className={researchStyles.editorHeading}><div><h2>Rate {community.name}</h2>{community.area && <p>{community.area}, {community.state ?? "Lagos"}</p>}</div></div>
    {alreadyRated && <p className={researchStyles.alreadyRated} role="alert">You’ve already rated within 500 m of this area. <Link href="/commi-research/submissions">My research <ArrowUpRight /></Link></p>}
    <div className={styles.scorePage}><div className={styles.scorePageContent}><div className={styles.scoreLayout}>
      <div className={styles.scorePreferenceColumn}>{preferenceCategories.map((category) => {
        const items = preferences.filter((preference) => preference.category === category.name);
        if (!items.length) return null;
        return <details className={`${styles.scoreCategory} ${styles.communityGroup}`} key={category.name} data-category={category.icon}>
          <summary className={styles.categorySummary}><span className={styles.categoryIcon}><AdminIcon name={category.icon} size={20} /></span><span className={styles.categoryTitle}><strong>{category.name}</strong><small>{category.description}</small></span><span className={styles.categoryCount}>{items.filter((item) => scores[item.id] != null).length} / {items.length} rated</span></summary>
          <div className={styles.scoreCategoryContent}>{items.map(({ id, label }) => <fieldset className={styles.scoreChoiceField} key={id}><div className={styles.scoreChoiceHeading}><legend>{label}</legend><span>{scores[id] == null ? "Unknown" : `${scores[id]} / 100`}</span></div><div className={styles.scoreChoices}>{choices.map(({ value, label: choice }) => <button key={value} type="button" className={styles.scoreChoice} aria-pressed={scores[id] === value} aria-label={`${label}: ${value}, ${choice}`} onClick={() => { const next = { ...scores, [id]: scores[id] === value ? null : value }; setScores(next); saveDraft(next, review); }}><span><strong>{value}</strong><small>{choice}</small></span></button>)}</div>{scores[id] != null && <button type="button" className={styles.scoreClear} onClick={() => { const next = { ...scores, [id]: null }; setScores(next); saveDraft(next, review); }}>Clear rating</button>}</fieldset>)}</div>
        </details>;
      })}</div>
      <aside className={styles.scoreSourceSection} aria-label="Add a review"><span className={styles.notePin} aria-hidden="true" /><label className={styles.field}>Add a review<textarea rows={7} placeholder="Share your experience of this community" value={review} onChange={(event) => { setReview(event.target.value); saveDraft(scores, event.target.value); }} maxLength={1000} /></label></aside>
    </div></div></div>
    <div className={researchStyles.editorActions}><button type="button" disabled={busy || submitted || alreadyRated} onClick={submit}>{busy ? "Submitting…" : submitted ? "Submitted" : onPrepared ? "Continue" : "Submit for review"}</button>{message && <p role="status">{message}</p>}{submitted && <Link href="/commi-research/submissions">My research <ArrowUpRight /></Link>}</div>
  </div>;
}
