"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { scoreLabel } from "@/lib/map-scoring";
import ResearchNav from "@/components/maps/ResearchNav";
import styles from "@/app/commi-research/contribute.module.css";

const samples = [
  { id: 1, author: "Tomi A.", area: "Yaba · Lagos Mainland", review: "Getting around is fairly easy, and there are plenty of shops nearby. Electricity can be inconsistent.", ratings: [["Easy commute", 75], ["Shops nearby", 100], ["Band A power", 50], ["Tarred roads", 75]] as const },
  { id: 2, author: "Deji O.", area: "Ikeja GRA · Ikeja", review: "The streets are generally quiet, with good road access. Water supply could be more reliable.", ratings: [["Quiet streets", 100], ["Tarred roads", 75], ["Reliable water", 50], ["Security", 75]] as const },
  { id: 3, author: "Sade K.", area: "Agege · Agege", review: "Markets and public transport are close by, although traffic can slow down the journey at busy times.", ratings: [["Markets nearby", 100], ["Public transport", 75], ["Less traffic", 25], ["Walkable streets", 50]] as const },
  { id: 4, author: "Femi A.", area: "Surulere · Surulere", review: "There are useful amenities around the area. Some streets need better drainage during heavy rain.", ratings: [["Shops nearby", 75], ["Hospitals nearby", 75], ["Good drainage", 25], ["Low flood risk", 50]] as const },
];

type Reaction = { vote?: "up" | "down"; saved?: boolean };
const reactionKey = "commi:sample-research-reactions:v1";
function readReactions() { try { return localStorage.getItem(reactionKey) ?? "{}"; } catch { return "{}"; } }
function subscribeReactions(callback: () => void) { window.addEventListener("commi-research-reactions", callback); window.addEventListener("storage", callback); return () => { window.removeEventListener("commi-research-reactions", callback); window.removeEventListener("storage", callback); }; }

export default function ResearchFeed({ embedded = false }: { embedded?: boolean }) {
  const raw = useSyncExternalStore(subscribeReactions, readReactions, () => "{}");
  const [savedOnly, setSavedOnly] = useState(false);
  const [notice, setNotice] = useState("");
  let reactions: Record<string, Reaction> = {};
  try { const parsed = JSON.parse(raw); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) reactions = parsed; } catch { /* Ignore invalid saved reactions. */ }
  function update(id: number, value: Reaction) {
    try { localStorage.setItem(reactionKey, JSON.stringify({ ...reactions, [id]: value })); window.dispatchEvent(new Event("commi-research-reactions")); setNotice(""); }
    catch { setNotice("Could not save your choice in this browser."); }
  }
  const visible = savedOnly ? samples.filter((post) => reactions[post.id]?.saved) : samples;
  return <div className={embedded ? styles.researchFeedEmbedded : styles.page}>{!embedded && <header className={styles.header}><Link className={styles.brand} href="/">commi<span>.</span></Link><div className={styles.headerActions}><Link className={`${styles.back} ${styles.desktopNav}`} href="/commi-research">Research map ↗</Link><ResearchNav /></div></header>}<div className={styles.researchFeed}><div className={styles.feedHeading}><h1>Research</h1><button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>{savedOnly ? "All posts" : "Saved"}</button></div><p className={styles.feedNotice}>Sample reviews and ratings</p>{notice && <p role="alert" className={styles.feedNotice}>{notice}</p>}<div className={styles.feedList}>{visible.map((post) => { const reaction = reactions[post.id] ?? {}; const average = Math.round(post.ratings.reduce((sum, [, score]) => sum + score, 0) / post.ratings.length); return <article className={styles.feedPost} key={post.id}><details><summary><span className={styles.feedAvatar} aria-hidden="true">{post.author[0]}</span><span className={styles.feedBody}><span className={styles.feedAuthor}>{post.author} <small>· Sample</small></span><span className={styles.feedArea}>{post.area} <strong className={styles.feedScore}>· {average}/100</strong></span><span className={styles.feedReview}>{post.review}</span><span className={styles.feedExpand}>View ratings <span aria-hidden="true">↗</span></span></span></summary><div className={styles.feedRatings}><h2>Ratings</h2>{post.ratings.map(([label, score]) => <div key={label}><span>{label}</span><strong>{scoreLabel(score)} <small>{score}/100</small></strong></div>)}</div></details><div className={styles.feedActions}><button type="button" aria-label={`Upvote ${post.author}'s research`} aria-pressed={reaction.vote === "up"} onClick={() => update(post.id, { ...reaction, vote: reaction.vote === "up" ? undefined : "up" })}><svg viewBox="0 0 24 24" width="19" height="19" fill={reaction.vote === "up" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg></button><button type="button" aria-label={`Downvote ${post.author}'s research`} aria-pressed={reaction.vote === "down"} onClick={() => update(post.id, { ...reaction, vote: reaction.vote === "down" ? undefined : "down" })}><svg viewBox="0 0 24 24" width="19" height="19" fill={reaction.vote === "down" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" /></svg></button><button type="button" className={styles.feedBookmark} aria-label={reaction.saved ? `Remove ${post.author}'s research from saved` : `Save ${post.author}'s research`} aria-pressed={Boolean(reaction.saved)} onClick={() => update(post.id, { ...reaction, saved: !reaction.saved })}><svg viewBox="0 0 24 24" width="19" height="19" fill={reaction.saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4z" /></svg></button></div></article>; })}{!visible.length && <p className={styles.feedNotice}>No saved research yet.</p>}</div></div></div>;
}
