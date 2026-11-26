"use client";

import { useState } from "react";
import AdminIcon from "@/components/admin/AdminIcon";
import { preferenceCategories } from "@/lib/preference-categories";
import { preferences } from "@/lib/preferences";
import type { Community } from "@/lib/admin";
import styles from "@/components/admin/admin.module.css";
import researchStyles from "@/app/commi-research/contribute.module.css";

const choices = [{ value: 0, label: "Very poor" }, { value: 25, label: "Poor" }, { value: 50, label: "Fair" }, { value: 75, label: "Good" }, { value: 100, label: "Excellent" }];

export default function ResearchEditor({ community }: { community: Community }) {
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [review, setReview] = useState("");
  return <div className={`${researchStyles.researchEditor} ${styles.comparisonSurface}`}>
    <div className={researchStyles.editorHeading}><div><h2>Rate {community.name}</h2><p>{community.area}, Lagos</p></div></div>
    <div className={styles.scorePage}><div className={styles.scorePageContent}><div className={styles.scoreLayout}>
      <div className={styles.scorePreferenceColumn}>{preferenceCategories.map((category) => {
        const items = preferences.filter((preference) => (category.ids as readonly string[]).includes(preference.id));
        return <details className={`${styles.scoreCategory} ${styles.communityGroup}`} key={category.name} data-category={category.icon}>
          <summary className={styles.categorySummary}><span className={styles.categoryIcon}><AdminIcon name={category.icon} size={20} /></span><span className={styles.categoryTitle}><strong>{category.name}</strong><small>{category.description}</small></span><span className={styles.categoryCount}>{items.filter((item) => scores[item.id] != null).length} / {items.length} rated</span></summary>
          <div className={styles.scoreCategoryContent}>{items.map(({ id, label }) => <fieldset className={styles.scoreChoiceField} key={id}><div className={styles.scoreChoiceHeading}><legend>{label}</legend><span>{scores[id] == null ? "Unknown" : `${scores[id]} / 100`}</span></div><div className={styles.scoreChoices}>{choices.map(({ value, label: choice }) => <button key={value} type="button" className={styles.scoreChoice} aria-pressed={scores[id] === value} aria-label={`${label}: ${value}, ${choice}`} onClick={() => setScores((current) => ({ ...current, [id]: current[id] === value ? null : value }))}><span><strong>{value}</strong><small>{choice}</small></span></button>)}</div>{scores[id] != null && <button type="button" className={styles.scoreClear} onClick={() => setScores((current) => ({ ...current, [id]: null }))}>Clear rating</button>}</fieldset>)}</div>
        </details>;
      })}</div>
      <aside className={styles.scoreSourceSection} aria-label="Add a review"><span className={styles.notePin} aria-hidden="true" /><label className={styles.field}>Add a review<textarea rows={7} placeholder="Share your experience of this community" value={review} onChange={(event) => setReview(event.target.value)} maxLength={1000} /></label></aside>
    </div></div></div>
    <div className={researchStyles.editorActions}><button type="button" disabled>Publish review</button><p>Publishing will be available when contributor accounts are connected.</p></div>
  </div>;
}
