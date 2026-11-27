"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import BackButton from "@/components/maps/BackButton";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ResearchNav from "@/components/maps/ResearchNav";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import { scoreLabel } from "@/lib/map-scoring";
import { createClient } from "@/lib/supabase/client";
import styles from "../contribute.module.css";
import adminStyles from "@/components/admin/admin.module.css";
import AdminIcon from "@/components/admin/AdminIcon";
import { preferenceCategories } from "@/lib/preference-categories";
import type { Preference } from "@/lib/admin";

type Submission = { id: string; community_ref: string; admin_origin: boolean; community_name: string; local_government: string; state: string; scores: Record<string, number>; review: string; created_at: string; status: string; provisional: boolean; source: string };
const pageSize = 20;
const submissionFields = "id,community_ref,admin_origin,community_name,local_government,state,scores,review,created_at,status,provisional,source";

function EditSubmission({ item, preferences, onCancel, onSaved }: { item: Submission; preferences: Preference[]; onCancel: () => void; onSaved: (scores: Record<string, number>, review: string) => void }) {
  const [scores, setScores] = useState<Record<string, number>>({ ...item.scores });
  const [review, setReview] = useState(item.review);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const choices = [{ value: 0, label: "Very poor" }, { value: 25, label: "Poor" }, { value: 50, label: "Fair" }, { value: 75, label: "Good" }, { value: 100, label: "Excellent" }];
  async function save() {
    if (!Object.keys(scores).length) { setError("Add at least one rating."); return; }
    setBusy(true); setError("");
    try {
      const { error: failure } = await createClient().rpc("edit_own_submission", { target_id: item.id, new_scores: scores, new_review: review.trim() });
      if (failure) throw failure;
      onSaved(scores, review.trim());
    } catch { setError("Could not save your changes. Please try again."); }
    finally { setBusy(false); }
  }
  return <div className={styles.submissionEditor}>
    {preferenceCategories.map((category) => {
      const entries = preferences.filter((preference) => preference.category === category.name && (preference.enabled || scores[preference.id] != null));
      if (!entries.length) return null;
      return <details key={category.name} className={`${adminStyles.scoreCategory} ${adminStyles.communityGroup}`} data-category={category.icon}>
        <summary className={adminStyles.categorySummary}><span className={adminStyles.categoryIcon}><AdminIcon name={category.icon} size={20} /></span><span className={adminStyles.categoryTitle}><strong>{category.name}</strong></span><span className={adminStyles.categoryCount}>{entries.filter((entry) => scores[entry.id] != null).length} / {entries.length} rated</span></summary>
        <div className={adminStyles.scoreCategoryContent}>{entries.map((entry) => <fieldset className={adminStyles.scoreChoiceField} key={entry.id}><div className={adminStyles.scoreChoiceHeading}><legend>{entry.label}</legend><span>{scores[entry.id] == null ? "Unknown" : `${scores[entry.id]} / 100`}</span></div><div className={adminStyles.scoreChoices}>{choices.map((choice) => <button type="button" key={choice.value} className={adminStyles.scoreChoice} aria-label={`${entry.label}: ${choice.value}, ${choice.label}`} aria-pressed={scores[entry.id] === choice.value} onClick={() => setScores((current) => { const next = { ...current }; if (next[entry.id] === choice.value) delete next[entry.id]; else next[entry.id] = choice.value; return next; })}><span><strong>{choice.value}</strong><small>{choice.label}</small></span></button>)}</div></fieldset>)}</div>
      </details>;
    })}
    <label className={styles.submissionReview}>Review<textarea value={review} onChange={(event) => setReview(event.target.value)} maxLength={1000} rows={5} /></label>
    {error && <p role="alert" className={styles.feedNotice}>{error}</p>}
    <div className={styles.submissionEditActions}><button type="button" onClick={onCancel} disabled={busy}>Cancel</button><button type="button" onClick={() => void save()} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
  </div>;
}

export default function MyResearchPage() {
  const { all: preferences } = usePreferenceCatalog();
  const router = useRouter();
  const [items, setItems] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const client = createClient();
        const { data } = await client.auth.getUser();
        if (!active) return;
        if (!data.user) { router.replace("/login?next=%2Fcommi-research%2Fsubmissions"); return; }
        const { data: rows, error: failure } = await client.from("research_submissions").select(submissionFields).eq("user_id", data.user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, pageSize - 1);
        if (failure) throw failure;
        if (active) { setItems((rows ?? []) as Submission[]); setMore((rows ?? []).length === pageSize); setLoading(false); }
      } catch { if (active) { setError("Could not load your research."); setLoading(false); } }
    }
    void load();
    return () => { active = false; };
  }, [router]);
  const loadMore = useCallback(async () => {
    if (!more || loadingMore) return;
    setLoadingMore(true); setError("");
    try {
      const client = createClient();
      const { data: auth } = await client.auth.getUser();
      if (!auth.user) { router.replace("/login?next=%2Fcommi-research%2Fsubmissions"); return; }
      const { data, error: failure } = await client.from("research_submissions").select(submissionFields).eq("user_id", auth.user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(items.length, items.length + pageSize - 1);
      if (failure) throw failure;
      setItems((previous) => [...previous, ...(data ?? []) as Submission[]]); setMore((data ?? []).length === pageSize);
    } catch { setError("Could not load more research."); }
    finally { setLoadingMore(false); }
  }, [items.length, loadingMore, more, router]);
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !more || loadingMore || error) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !timer) timer = setTimeout(() => void loadMore(), 300); else if (!entry.isIntersecting && timer) { clearTimeout(timer); timer = undefined; } });
    observer.observe(node);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [more, loadingMore, error, loadMore]);
  async function deleteSubmission(item: Submission) {
    if (deletingId) return;
    const message = item.admin_origin
      ? `Delete your research for ${item.community_name}? Its admin ratings will be removed from the map, along with its votes and bookmarks.`
      : `Delete your research for ${item.community_name}? Its votes and bookmarks will also be removed.`;
    if (!window.confirm(message)) return;
    setDeletingId(item.id); setError("");
    try {
      const { error: failure } = await createClient().rpc("delete_own_submission", { target_id: item.id });
      if (failure) throw failure;
      setItems((previous) => previous.filter((entry) => entry.id !== item.id));
      if (editingId === item.id) setEditingId(null);
    } catch { setError("Could not delete your research. Please try again."); }
    finally { setDeletingId(null); }
  }
  return <main className={styles.page}>
    <header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/commi-research">Research map <ArrowUpRight /></Link><BackButton /><ResearchNav /></div></header>
    <div className={styles.researchFeed}>
      <div className={styles.feedHeading}><h1>My research</h1><Link className={styles.contributeLink} href="/commi-research">Contribute to research <span aria-hidden="true"><ArrowUpRight /></span></Link></div>
      {loading ? <p className={styles.feedNotice}>Loading…</p> : <>
        <div className={styles.feedList}>{items.map((item) => {
          const values = Object.values(item.scores).filter((value) => typeof value === "number");
          const average = values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
          return <article className={`${styles.feedPost} ${styles.ownSubmission}`} key={item.id}>
            <details><summary><span className={styles.feedAvatar} aria-hidden="true">{item.community_name.charAt(0).toUpperCase()}</span><span className={styles.feedBody}>
              <span className={styles.feedAuthor}>{item.community_name} <small>· {item.status === "pending" ? "Pending review" : item.status}</small></span>
              <span className={styles.feedArea}>{item.local_government}, {item.state} <strong className={styles.feedScore}>· {average === null ? "Unknown" : `${average}/100`}</strong></span>
              <time className={styles.feedTimestamp} dateTime={item.created_at}>{new Date(item.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
              {item.provisional && <span className={styles.feedProvisional}>Provisional research</span>}{item.review && <span className={styles.feedReview}>{item.review}</span>}<span className={styles.feedExpand}><span className={styles.feedExpandClosed}>View ratings <span aria-hidden="true">↓</span></span><span className={styles.feedExpandOpen}>Hide ratings <span aria-hidden="true">↑</span></span></span>
            </span></summary><div className={styles.feedRatings} tabIndex={0} role="region" aria-label="Research ratings"><h2>Ratings</h2>{Object.entries(item.scores).map(([id, score]) => <div key={id}><span>{preferences.find((preference) => preference.id === id)?.label ?? id}</span><strong>{scoreLabel(score)} <small>{score}/100</small></strong></div>)}{item.source && <section className={styles.feedSource}><h2>Source</h2><p>{item.source}</p></section>}</div></details>
            <div className={styles.submissionActions}>{item.admin_origin ? <Link href={`/admin/communities/${encodeURIComponent(item.community_ref)}/scores`}>Edit</Link> : <button type="button" onClick={() => setEditingId(editingId === item.id ? null : item.id)}>Edit</button>}<button type="button" disabled={Boolean(deletingId)} onClick={() => void deleteSubmission(item)}>{deletingId === item.id ? "Deleting…" : "Delete"}</button></div>
            {editingId === item.id && !item.admin_origin && <EditSubmission item={item} preferences={preferences} onCancel={() => setEditingId(null)} onSaved={(scores, review) => { const changed = JSON.stringify(Object.entries(item.scores).sort()) !== JSON.stringify(Object.entries(scores).sort()) || item.review !== review; setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, scores, review, status: changed ? "pending" : entry.status } : entry)); setEditingId(null); }} />}
          </article>;
        })}</div>
        {!items.length && !error && <div className={styles.empty}>No research submitted yet.</div>}{error && <p role="alert" className={styles.feedNotice}>{error}</p>}{more && <div ref={sentinel} className={styles.loadMore}><button type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load more"}</button></div>}
      </>}
    </div>
  </main>;
}
