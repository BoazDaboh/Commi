"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import BackButton from "@/components/maps/BackButton";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { scoreLabel } from "@/lib/map-scoring";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
import ResearchNav from "./ResearchNav";
import styles from "@/app/commi-research/contribute.module.css";

type Post = { id: string; user_id?: string | null; author_name: string; community_name: string; local_government: string; state: string; scores: Record<string, number>; review: string; created_at: string; status: "pending" | "approved" | "nullified"; upvotes: number; downvotes: number; nullified_reason: string | null; admin_origin: boolean; source: string; provisional: boolean };
type Tab = "all" | "saved" | "pending" | "approved" | "nullified";
type Batch = { posts: Post[]; votes: Record<string, number>; saved: string[]; hasMore: boolean };
const fields = "id,author_name,community_name,local_government,state,scores,review,observed_on,status,created_at,upvotes,downvotes,nullified_reason,admin_origin,source,provisional";
const pageSize = 20;
function dayBoundary(value: string, nextDay = false) { const date = new Date(`${value}T00:00:00`); if (nextDay) date.setDate(date.getDate() + 1); return date.toISOString(); }

function Arrow({ direction, active }: { direction: "up" | "down"; active: boolean }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={direction === "up" ? "M12 3 4 11h5v9h6v-9h5z" : "m12 21 8-8h-5V4H9v9H4z"} /></svg>;
}

export default function ResearchFeed({ embedded = false }: { embedded?: boolean }) {
  const { all: preferences } = usePreferenceCatalog();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(embedded ? "pending" : "all");
  const [search, setSearch] = useState("");
  const [queryText, setQueryText] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [preferenceFilter, setPreferenceFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  useEffect(() => { const timer = window.setTimeout(() => setQueryText(search.trim()), 300); return () => window.clearTimeout(timer); }, [search]);
  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [notice, setNotice] = useState("");
  const [info, setInfo] = useState("");
  const [revision, setRevision] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [autoApprove, setAutoApprove] = useState(false);
  const [settingReady, setSettingReady] = useState(false);
  const [settingBusy, setSettingBusy] = useState(false);
  const [settingError, setSettingError] = useState("");
  const generation = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => { if (active) setAuthReady(true); }, 10000);
    try {
      const client = createClient();
      void client.auth.getUser().then(({ data }) => { if (active) { setUserId(data.user?.id ?? null); setAuthReady(true); window.clearTimeout(timeout); } }).catch(() => { if (active) { setAuthReady(true); window.clearTimeout(timeout); } });
      const { data } = client.auth.onAuthStateChange((_event, session) => { if (active) { setUserId(session?.user.id ?? null); setAuthReady(true); } });
      return () => { active = false; window.clearTimeout(timeout); data.subscription.unsubscribe(); };
    } catch { window.clearTimeout(timeout); Promise.resolve().then(() => { if (active) setAuthReady(true); }); return () => { active = false; }; }
  }, []);

  const fetchBatch = useCallback(async (start: number): Promise<Batch> => {
    const client = createClient();
    let ids: string[] | undefined;
    let pageCount = 0;
    if (tab === "saved") {
      if (!userId) return { posts: [], votes: {}, saved: [], hasMore: false };
      const { data, error } = await client.from("research_bookmarks").select("submission_id").eq("user_id", userId).order("created_at", { ascending: false }).order("submission_id", { ascending: false }).range(start, start + pageSize - 1);
      if (error) throw error;
      ids = (data ?? []).map((item) => item.submission_id as string);
      pageCount = ids.length;
      if (!ids.length) return { posts: [], votes: {}, saved: [], hasMore: false };
    }
    const status = embedded ? tab : "approved";
    let query = client.from("research_submissions").select(embedded ? `${fields},user_id` : fields).eq("status", status).order("created_at", { ascending: false }).order("id", { ascending: false });
    const term = queryText.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
    if (term) query = query.or(`community_name.ilike.%${term}%,local_government.ilike.%${term}%,author_name.ilike.%${term}%,review.ilike.%${term}%`);
    if (stateFilter) query = query.eq("state", stateFilter);
    if (preferenceFilter && /^[a-zA-Z0-9_-]+$/.test(preferenceFilter)) query = query.not(`scores->${preferenceFilter}`, "is", null);
    if (dateFrom) query = query.gte("created_at", dayBoundary(dateFrom));
    if (dateTo) query = query.lt("created_at", dayBoundary(dateTo, true));
    query = ids ? query.in("id", ids) : query.range(start, start + pageSize - 1);
    const { data: rows, error } = await query;
    if (error) throw error;
    const fetched = (rows ?? []) as unknown as Post[];
    if (!ids) pageCount = fetched.length;
    const postIds = fetched.map((post) => post.id);
    if (!userId || !postIds.length) return { posts: fetched, votes: {}, saved: [], hasMore: pageCount === pageSize };
    const [voteResult, bookmarkResult] = await Promise.all([
      client.from("research_votes").select("submission_id,vote").eq("user_id", userId).in("submission_id", postIds),
      client.from("research_bookmarks").select("submission_id").eq("user_id", userId).in("submission_id", postIds),
    ]);
    if (voteResult.error || bookmarkResult.error) throw voteResult.error ?? bookmarkResult.error;
    return { posts: fetched, votes: Object.fromEntries((voteResult.data ?? []).map((item) => [item.submission_id, item.vote])), saved: (bookmarkResult.data ?? []).map((item) => item.submission_id), hasMore: pageCount === pageSize };
  }, [embedded, tab, userId, queryText, stateFilter, preferenceFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (!authReady) return;
    const generationRef = generation;
    const current = ++generationRef.current;
    Promise.resolve().then(async () => {
      setLoading(true); setLoadingMore(false); setNotice("");
      try {
        const batch = await fetchBatch(0);
        if (generationRef.current !== current) return;
        setPosts(batch.posts); setVotes(batch.votes); setBookmarks(batch.saved); setHasMore(batch.hasMore); setOffset(pageSize);
      } catch { if (generationRef.current === current) { setPosts([]); setNotice("Could not load research."); } }
      finally { if (generationRef.current === current) setLoading(false); }
    });
    return () => { generationRef.current++; };
  }, [authReady, fetchBatch, revision]);

  useEffect(() => {
    if (!embedded || !authReady || !userId) return;
    let active = true;
    void createClient().rpc("get_research_auto_approve").then(({ data, error }) => { if (active) { if (error) setSettingError("Could not load moderation settings. Check your moderator access."); else { setSettingError(""); setAutoApprove(Boolean(data)); setSettingReady(true); } } });
    return () => { active = false; };
  }, [embedded, authReady, userId]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    const current = generation.current;
    setLoadingMore(true);
    try {
      const batch = await fetchBatch(offset);
      if (generation.current !== current) return;
      setPosts((previous) => [...previous, ...batch.posts]); setVotes((previous) => ({ ...previous, ...batch.votes })); setBookmarks((previous) => [...new Set([...previous, ...batch.saved])]); setHasMore(batch.hasMore); setOffset((previous) => previous + pageSize);
    } catch { if (generation.current === current) setNotice("Could not load more research."); }
    finally { if (generation.current === current) setLoadingMore(false); }
  }, [fetchBatch, hasMore, loading, loadingMore, offset]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || loading || loadingMore || notice) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !timer) timer = setTimeout(() => void loadMore(), 300); else if (!entry.isIntersecting && timer) { clearTimeout(timer); timer = undefined; } });
    observer.observe(node);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [hasMore, loadMore, loading, loadingMore, notice]);

  function requireLogin() { if (userId) return false; router.push("/login?next=%2Fcommi-research%2Freviews"); return true; }
  async function vote(post: Post, direction: 1 | -1) {
    if (requireLogin() || busyId) return;
    setBusyId(post.id); setNotice(""); setInfo("");
    try {
      const client = createClient();
      const { error } = await client.rpc("cast_research_vote", { target_id: post.id, requested_vote: direction });
      if (error) throw error;
      const [postResult, voteResult] = await Promise.all([
        client.from("research_submissions").select("status,upvotes,downvotes,nullified_reason").eq("id", post.id).maybeSingle(),
        client.from("research_votes").select("vote").eq("user_id", userId!).eq("submission_id", post.id).maybeSingle(),
      ]);
      if (postResult.error || voteResult.error) {
        setNotice("Your vote was saved, but the updated count could not be loaded.");
        return;
      }
      setVotes((previous) => ({ ...previous, [post.id]: voteResult.data?.vote ?? 0 }));
      const updated = postResult.data;
      if (!updated || updated.status === "nullified") {
        setInfo("Research was nullified by votes.");
        if (!embedded || tab !== "nullified") setPosts((previous) => previous.filter((item) => item.id !== post.id));
      } else {
        setPosts((previous) => previous.map((item) => item.id === post.id ? { ...item, ...updated } : item));
      }
    } catch { setNotice("Could not record your vote. Please try again."); }
    finally { setBusyId(""); }
  }
  async function bookmark(post: Post) {
    if (requireLogin() || !userId || busyId) return;
    setBusyId(post.id); setNotice(""); setInfo("");
    try {
      const client = createClient();
      const saved = bookmarks.includes(post.id);
      const { error } = saved ? await client.from("research_bookmarks").delete().eq("user_id", userId).eq("submission_id", post.id) : await client.from("research_bookmarks").insert({ user_id: userId, submission_id: post.id });
      if (error) throw error;
      setBookmarks((previous) => saved ? previous.filter((id) => id !== post.id) : [...previous, post.id]);
      if (tab === "saved" && saved) setPosts((previous) => previous.filter((item) => item.id !== post.id));
    } catch { setNotice("Could not save this research."); }
    finally { setBusyId(""); }
  }
  async function moderate(post: Post, nextStatus: "approved" | "nullified") {
    if (busyId) return;
    setBusyId(post.id); setNotice(""); setInfo("");
    try {
      const { error } = await createClient().rpc("moderate_research", { target_id: post.id, next_status: nextStatus });
      if (error) throw error;
      setInfo(nextStatus === "approved" ? "Research approved." : "Research nullified.");
      setRevision((value) => value + 1);
    } catch { setNotice("Could not update this research."); }
    finally { setBusyId(""); }
  }
  async function linkResearch(post: Post) {
    if (busyId) return;
    setBusyId(post.id); setNotice(""); setInfo("");
    try {
      const { error } = await createClient().rpc("claim_admin_research", { target_id: post.id });
      if (error) throw error;
      setInfo("Research linked to your account."); setRevision((value) => value + 1);
    } catch { setNotice("Could not link this research. It may already belong to another account."); }
    finally { setBusyId(""); }
  }
  async function toggleAutoApprove() {
    if (!settingReady || settingBusy) return;
    setSettingBusy(true); setNotice("");
    try {
      const { error } = await createClient().rpc("set_research_auto_approve", { enabled: !autoApprove });
      if (error) throw error;
      setAutoApprove(!autoApprove);
    } catch { setNotice("Could not update auto-approve."); }
    finally { setSettingBusy(false); }
  }

  const tabs: { id: Tab; label: string }[] = embedded ? [{ id: "pending", label: "Pending" }, { id: "approved", label: "Approved" }, { id: "nullified", label: "Nullified" }] : [{ id: "all", label: "All" }, { id: "saved", label: "Saved" }];
  return <div className={embedded ? styles.researchFeedEmbedded : styles.page}>
    {!embedded && <header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/commi-research">Research map <ArrowUpRight /></Link><BackButton /><ResearchNav /></div></header>}
    <div className={styles.researchFeed}>
      <div className={styles.feedHeading}><h1>Research</h1>{embedded && <button type="button" role="switch" aria-checked={autoApprove} className={styles.autoApprove} disabled={!settingReady || settingBusy} onClick={toggleAutoApprove}>Auto-approve <span aria-hidden="true" /></button>}</div>
      <div className={styles.feedFilters}>
        <div className={styles.feedSearch}><input type="search" aria-label="Search research" placeholder="Search research" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /><details className={styles.feedFilterMenu}><summary aria-label="Filter research" title="Filter research"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4" /><circle cx="8" cy="7" r="1.5" fill="white" /><circle cx="15" cy="12" r="1.5" fill="white" /></svg>{(stateFilter || preferenceFilter || dateFrom || dateTo) && <span className={styles.feedFilterDot} />}</summary><div className={styles.feedFilterPanel}>
          <label>State<select value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}><option value="">All states</option>{["Lagos", "Ogun", "Oyo", "Osun", "Ondo", "Ekiti"].map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
          <label>Preference<select value={preferenceFilter} onChange={(event) => setPreferenceFilter(event.target.value)}><option value="">All preferences</option>{preferences.filter((preference) => preference.enabled).map((preference) => <option key={preference.id} value={preference.id}>{preference.label}</option>)}</select></label>
          <div className={styles.feedFilterDates}><label>From<input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} /></label><label>To<input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} /></label></div>
          <button type="button" onClick={() => { setStateFilter(""); setPreferenceFilter(""); setDateFrom(""); setDateTo(""); }}>Clear filters</button>
        </div></details></div>
      </div>
      <div className={styles.feedTabs} role="tablist" aria-label="Research status">{tabs.map((item) => <button type="button" role="tab" key={item.id} aria-selected={tab === item.id} onClick={() => { setInfo(""); setTab(item.id); }}>{item.label}</button>)}</div>
      {embedded && <details className={styles.voteRules}><summary>Vote thresholds</summary><p>10–49 votes: 70% downvotes · 50–199: 65% · 200+: 60%.</p></details>}
      {notice && <p role="alert" className={styles.feedNotice}>{notice}</p>}
      {settingError && <p role="alert" className={styles.feedNotice}>{settingError}</p>}
      {info && <p role="status" className={styles.feedNotice}>{info}</p>}
      {loading ? <p className={styles.feedNotice}>Loading…</p> : <>
        <div className={styles.feedList}>{posts.map((post) => {
          const scores = Object.entries(post.scores).filter(([, value]) => typeof value === "number");
          const average = scores.length ? Math.round(scores.reduce((sum, [, value]) => sum + value, 0) / scores.length) : null;
          const currentVote = votes[post.id] ?? 0;
          const saved = bookmarks.includes(post.id);
          return <article className={styles.feedPost} key={post.id}><details><summary><span className={styles.feedAvatar} aria-hidden="true">{post.author_name.charAt(0).toUpperCase()}</span><span className={styles.feedBody}><span className={styles.feedAuthor}>{post.author_name}{embedded && <small> · {post.status === "nullified" ? post.nullified_reason === "votes" ? "Nullified by votes" : "Nullified by admin" : post.status}</small>}</span><span className={styles.feedArea}>{post.community_name} · {post.local_government} <strong className={styles.feedScore}>· {average === null ? "Unknown" : `${average}/100`}</strong></span><time className={styles.feedTimestamp} dateTime={post.created_at}>{new Date(post.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>{post.provisional && <span className={styles.feedProvisional}>Provisional research</span>}{post.review && <span className={styles.feedReview}>{post.review}</span>}<span className={styles.feedExpand}><span className={styles.feedExpandClosed}>View ratings <span aria-hidden="true">↓</span></span><span className={styles.feedExpandOpen}>Hide ratings <span aria-hidden="true">↑</span></span></span></span></summary><div className={styles.feedRatings} tabIndex={0} role="region" aria-label="Research ratings"><h2>Ratings</h2>{scores.map(([id, score]) => <div key={id}><span>{preferences.find((preference) => preference.id === id)?.label ?? id}</span><strong>{scoreLabel(score)} <small>{score}/100</small></strong></div>)}{post.source && <section className={styles.feedSource}><h2>Source</h2><p>{post.source}</p></section>}</div></details>
            <div className={styles.feedActions}><button type="button" className={styles.voteUp} disabled={Boolean(busyId) || post.status !== "approved"} aria-label={`Upvote research in ${post.community_name}`} aria-pressed={currentVote === 1} onClick={() => void vote(post, 1)}><Arrow direction="up" active={currentVote === 1} /><span>{post.upvotes}</span></button><button type="button" className={styles.voteDown} disabled={Boolean(busyId) || post.status !== "approved"} aria-label={`Downvote research in ${post.community_name}`} aria-pressed={currentVote === -1} onClick={() => void vote(post, -1)}><Arrow direction="down" active={currentVote === -1} /><span>{post.downvotes}</span></button>{post.status === "approved" && <button type="button" className={styles.feedBookmark} disabled={Boolean(busyId)} aria-label={saved ? `Remove saved research in ${post.community_name}` : `Save research in ${post.community_name}`} aria-pressed={saved} onClick={() => void bookmark(post)}><svg viewBox="0 0 24 24" width="19" height="19" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" /></svg></button>}</div>
            {embedded && <div className={styles.moderationActions}>{post.admin_origin && !post.user_id && <button type="button" disabled={Boolean(busyId)} onClick={() => void linkResearch(post)}>Link to my research</button>}{post.status !== "approved" && <button type="button" disabled={Boolean(busyId)} onClick={() => void moderate(post, "approved")}>Approve</button>}{post.status !== "nullified" && <button type="button" disabled={Boolean(busyId)} onClick={() => void moderate(post, "nullified")}>Reject</button>}</div>}
          </article>;
        })}</div>
        {!posts.length && !notice && <p className={styles.feedNotice}>{tab === "saved" && !userId ? "Log in to see saved research." : tab === "saved" ? "No saved research yet." : `No ${embedded ? tab + " " : ""}research yet.`}</p>}
        {tab === "saved" && !userId && <Link className={styles.feedLogin} href="/login?next=%2Fcommi-research%2Freviews">Login or join <ArrowUpRight /></Link>}
        {hasMore && <div className={styles.loadMore} ref={sentinel}><button type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load more"}</button></div>}
      </>}
    </div>
  </div>;
}
