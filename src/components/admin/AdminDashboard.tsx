"use client";

import { southwestLgas } from "@/lib/southwest-lgas";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { preferenceCategories, categoryDetails } from "@/lib/preference-categories";
import { preferenceAggregate, scoreLabel } from "@/lib/map-scoring";
import {
  completeness,
  type AdminSection,
  type Community,
  type Feedback,
} from "@/lib/admin";
import { useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import AdminEditor, { type Editor } from "./AdminEditor";
import { useComparisonStorage, type ComparisonSettings } from "./comparisonStorage";
import styles from "./admin.module.css";
import IncrementalList from "@/components/IncrementalList";
import useMapInteraction from "@/components/maps/useMapInteraction";

const MapDataMap = dynamic(() => import("./MapDataMap"), { ssr: false, loading: () => <div className={styles.mapLoading}>Loading map…</div> });

const headings: Record<AdminSection, { title: string; description: string }> = {
  overview: {
    title: "Overview",
    description: "Your community data at a glance.",
  },
  communities: {
    title: "Communities",
    description: "Manage the places on your map.",
  },
  preferences: {
    title: "Preferences",
    description: "Choose what matters on the map.",
  },
  "map-data": {
    title: "Map data",
    description: "Review scores before they go live.",
  },
  research: { title: "Rate research", description: "" },
  feedback: {
    title: "Feedback",
    description: "Listen to the people using Commi.",
  },
};

function Status({ value }: { value: string }) {
  return (
    <span
      className={`${styles.status} ${value === "published" || value === "resolved" ? styles.statusGreen : value === "new" ? styles.statusOrange : styles.statusNeutral}`}
    >
      <span />
      {value[0].toUpperCase() + value.slice(1)}
    </span>
  );
}

function Empty({
  text,
  hint = "Try another search or filter.",
}: {
  text: string;
  hint?: string;
}) {
  return (
    <div className={styles.empty}>
      <AdminIcon name="search" size={25} />
      <strong>{text}</strong>
      {hint && <span>{hint}</span>}
    </div>
  );
}

function Search({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className={styles.search}>
      <AdminIcon name="search" size={17} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function AdminDashboard({ section, mapState = "Lagos" }: { section: AdminSection; mapState?: string }) {
  const router = useRouter();
  const {
    communities,
    databaseStatus,
    feedbackLoading, feedbackHasMore, feedbackError, loadMoreFeedback,
    publishedCommunities,
    preferences,
    feedback,
    publishCommunity,
    unpublishCommunity,
    busy,
    savePreference,
    setFeedbackStatus,
    notify,
  } = useAdmin();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [category, setCategory] = useState("All categories");
  const [feedbackFilter, setFeedbackFilter] = useState("all");
  const [feedbackId, setFeedbackId] = useState(feedback[0]?.id);
  const [communityId, setCommunityId] = useState(communities[0]?.id);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorQuery, setInspectorQuery] = useState("");
  const comparison = useComparisonStorage();
  const compareSectionRef = useRef<HTMLElement>(null);
  const feedbackSentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = feedbackSentinel.current;
    if (section !== "feedback" || !node || !feedbackHasMore || feedbackLoading) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !timer) timer = setTimeout(() => { void loadMoreFeedback(); }, 300); else if (!entry.isIntersecting && timer) { clearTimeout(timer); timer = undefined; } }, { rootMargin: "80px" });
    observer.observe(node);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [section, feedbackHasMore, feedbackLoading, loadMoreFeedback, feedback.length]);
  const selectedHeat = comparison.current.preferences;
  const [choosingMapPreferences, setChoosingMapPreferences] = useState(false);
  const { mapContainer, active: mapInteractive, setActive: setMapInteractive } = useMapInteraction();
  const compareIds = comparison.current.ids;
  const [openComparePicker, setOpenComparePicker] = useState<number | null>(null);
  const [compareQuery, setCompareQuery] = useState("");
  const includeDrafts = comparison.current.includeDrafts;
  const enabled = preferences.filter(({ enabled }) => enabled);
  const heatIds = selectedHeat.filter((id) =>
    enabled.some((preference) => preference.id === id),
  );
  const published = publishedCommunities;
  const drafts = communities.filter(({ status }) => status === "draft");
  const unread = feedback.filter(({ status }) => status === "new");
  const visibleCommunities = (includeDrafts ? communities : published).filter((community) => (community.state ?? "Lagos") === mapState);
  const activeCommunity =
    visibleCommunities.find(({ id }) => id === communityId) ?? visibleCommunities[0];
  const hasComparison = heatIds.length > 0 && compareIds.every((id) => visibleCommunities.some((community) => community.id === id));
  const needle = query.trim().toLowerCase();
  const communityResults = communities.filter(
    (item) =>
      `${item.name} ${item.area}`.toLowerCase().includes(needle) &&
      (statusFilter === "all" ||
        (statusFilter === "published"
          ? item.published
          : item.status === statusFilter)),
  );
  const preferenceResults = preferences.filter(
    (item) =>
      item.label.toLowerCase().includes(needle) &&
      (category === "All categories" || category === item.category),
  );
  const feedbackResults = feedback.filter(
    (item) =>
      `${item.name} ${item.message} ${item.email}`
        .toLowerCase()
        .includes(needle) &&
      (feedbackFilter === "all" || item.status === feedbackFilter),
  );
  const activeFeedback =
    feedbackResults.find(({ id }) => id === feedbackId) ?? feedbackResults[0];

  function updateComparison(next: ComparisonSettings) {
    const items = next.includeDrafts ? communities : publishedCommunities;
    const first = items.find((item) => item.id === next.ids[0]);
    const second = items.find((item) => item.id === next.ids[1]);
    if (!comparison.update(next, first && second ? [`${first.name} · ${first.area}`, `${second.name} · ${second.area}`] : undefined)) notify("Could not save comparison in this browser.");
  }

  function toggleHeat(id: string) {
    const preferences = selectedHeat.includes(id) ? selectedHeat.filter((value) => value !== id) : [...selectedHeat, id];
    updateComparison({ ...comparison.current, preferences });
  }

  function changePublication(community: Community) {
    if (community.status === "draft") void publishCommunity(community.id);
    else void unpublishCommunity(community.id);
  }

  function communityCards(items: Community[]) {
    return (
      <div className={styles.communityGrid}>
        {items.map((community) => {
          const coverage = completeness(community, preferences);
          const count = enabled.filter(({ id }) => community.scores[id] != null).length;
          return (
            <article className={styles.communityCard} key={community.id}>
              <div className={styles.communityCardTop}>
                <button className={styles.communityName} onClick={() => router.push(`/admin/communities/${encodeURIComponent(community.id)}/edit`)}>
                  <span><strong>{community.name}</strong><small>{community.id.startsWith("db-") ? `Review: ${community.updated}` : community.area}</small></span>
                </button>
                <Status value={community.status} />
              </div>
              <div className={styles.communityCardCoverage}>
                <span>Data coverage</span><strong>{coverage}%</strong>
              </div>
              <span className={styles.coverageTrack}><span style={{ width: `${coverage}%` }} /></span>
              <div className={styles.communityCardFooter}>
                <span>{count}/{enabled.length} preferences</span>
                <span className={styles.communityCardActions}><button className={styles.textLink} onClick={() => router.push(`/admin/communities/${encodeURIComponent(community.id)}/scores`)} aria-label={`Edit ${community.name} scores`}>Edit scores <AdminIcon name="arrow" size={15} /></button><button type="button" className={styles.communityPublish} disabled={busy} onClick={() => changePublication(community)}>{community.published ? "Unpublish" : "Publish"}</button></span>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  function communityGroups(items: Community[], filtered = false, state = "Lagos") {
    const groups = new Map<string, Community[]>((southwestLgas[state] ?? []).map((name) => [name, []]));
    for (const community of items) {
      const name = community.area.trim() || "Unassigned";
      const group = groups.get(name);
      if (group) group.push(community); else groups.set(name, [community]);
    }
    return <div className={styles.communityGroups}>
      {Array.from(groups.entries()).filter(([name, members]) => !filtered || (members.length > 0 || (statusFilter === "all" && (!needle || name.toLowerCase().includes(needle))))).sort(([a], [b]) => a.localeCompare(b)).map(([name, members]) => (
        <details className={styles.communityGroup} key={name}>
          <summary><strong>{name}</strong><span>{members.length} {members.length === 1 ? "community" : "communities"}</span></summary>
          {members.length ? <IncrementalList key={`${name}:${query}:${statusFilter}`} items={members}>{(visible) => communityCards(visible)}</IncrementalList> : <p className={styles.groupEmpty}>No communities added yet.</p>}
        </details>
      ))}
    </div>;
  }

  function feedbackStatusButton(
    item: Feedback,
    status: Feedback["status"],
    label: string,
  ) {
    return (
      <button
        type="button"
        className={
          status === "resolved" ? styles.primaryButton : styles.secondaryButton
        }
        onClick={() => setFeedbackStatus(item.id, status)}
      >
        <AdminIcon name="check" size={16} />
        {label}
      </button>
    );
  }

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.locationDot} />
            LAGOS STATE
          </div>
          <h1>{headings[section].title}</h1>
        </div>
        {section === "preferences" ? (
          <button
            className={styles.primaryButton}
            onClick={() => setEditor({ kind: "preference" })}
          >
            <AdminIcon name="plus" size={17} />
            Add preference
          </button>
        ) : section === "map-data" ? (
          <button
            className={styles.primaryButton}
            disabled={!activeCommunity}
            onClick={() =>
              activeCommunity &&
              router.push(`/admin/communities/${encodeURIComponent(activeCommunity.id)}/scores`)
            }
          >
            <AdminIcon name="edit" size={17} />
            Edit scores
          </button>
        ) : (
          section !== "feedback" && (
            <button
              className={styles.primaryButton}
              onClick={() => setEditor({ kind: "community" })}
            >
              <AdminIcon name="plus" size={17} />
              Add community
            </button>
          )
        )}
      </div>

      {section === "overview" && (
        <div className={styles.overviewRefresh}>
          <div className={styles.overviewStats}>
            {[
              { label: "Communities", value: databaseStatus === "connected" ? communities.length : "—", icon: "communities" as const, href: "/admin/communities" },
              { label: "With scores", value: databaseStatus === "connected" ? communities.filter(({ scores }) => Object.values(scores).some((score) => score != null)).length : "—", icon: "map-data" as const, href: "/admin/map-data" },
              { label: "Active preferences", value: enabled.length, icon: "preferences" as const, href: "/admin/preferences" },
              { label: "Local governments", value: databaseStatus === "connected" ? new Set(communities.map(({ area }) => area)).size : "—", icon: "layers" as const, href: "/admin/communities" },
            ].map((item) => <Link key={item.label} href={item.href} className={styles.overviewStat}>
              <span className={styles.overviewStatTop}><span className={styles.overviewStatIcon}><AdminIcon name={item.icon} size={19} /></span><AdminIcon name="external" size={16} /></span>
              <strong>{item.value}</strong><span className={styles.overviewStatLabel}>{item.label}</span>
            </Link>)}
          </div>

          <div className={styles.overviewBody}>
            <section className={styles.overviewAreas}>
              <div className={styles.overviewSectionHeading}><div><span className={styles.overviewKicker}>LAGOS STATE</span><h2>Communities by LGA</h2></div><Link href="/admin/communities" className={styles.overviewTextLink}>View all <AdminIcon name="arrow" size={16} /></Link></div>
              {databaseStatus === "loading" ? <p className={styles.overviewEmpty}>Loading communities…</p> : databaseStatus === "offline" ? <p className={styles.overviewEmpty}>Community data is unavailable.</p> : communities.length === 0 ? <p className={styles.overviewEmpty}>No communities yet.</p> : <div className={styles.overviewAreaList}>
                {Array.from(communities.filter((community) => (community.state ?? "Lagos") === "Lagos").reduce((groups, community) => groups.set(community.area, (groups.get(community.area) ?? 0) + 1), new Map<string, number>()))
                  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([area, count]) => <Link href="/admin/communities" key={area} className={styles.overviewAreaRow}><span className={styles.overviewAreaIcon}><AdminIcon name="pin" size={17} /></span><span className={styles.overviewAreaName}>{area}<small>Local government</small></span><strong>{count}</strong><AdminIcon name="arrow" size={16} /></Link>)}
              </div>}
            </section>

            <div className={styles.overviewSide}>
              <Link href="/admin/research" className={styles.overviewResearch}>
                <span className={styles.overviewResearchIcon}><AdminIcon name="research" size={22} /></span>
                <span className={styles.overviewResearchText}><span className={styles.overviewKicker}>RESEARCH</span><strong>Review submissions</strong><span>Approve and manage community research</span></span>
                <AdminIcon name="external" size={19} />
              </Link>
              <section className={styles.overviewQuick}>
                <div className={styles.overviewSectionHeading}><div><span className={styles.overviewKicker}>YOUR WORKSPACE</span><h2>Quick access</h2></div></div>
                <Link href="/admin/map-data"><span><AdminIcon name="map-data" size={18} />Map data</span><AdminIcon name="arrow" size={16} /></Link>
                <Link href="/admin/preferences"><span><AdminIcon name="preferences" size={18} />Preferences</span><AdminIcon name="arrow" size={16} /></Link>
                <Link href="/admin/communities"><span><AdminIcon name="communities" size={18} />Communities</span><AdminIcon name="arrow" size={16} /></Link>
              </section>
            </div>
          </div>
        </div>
      )}

      {section === "communities" && (
        <>
          <section className={styles.filterSection} aria-label="Community filters">
            <div className={styles.toolbar}>
            <div className={styles.tabs} aria-label="Community status">
              {[
                ["all", "All communities", communities.length],
                ["published", "Published", published.length],
                ["draft", "Drafts", drafts.length],
              ].map(([id, label, count]) => (
                <button
                  key={id}
                  className={statusFilter === id ? styles.tabActive : ""}
                  aria-pressed={statusFilter === id}
                  onClick={() => setStatusFilter(String(id))}
                >
                  {label}
                  <span>{count}</span>
                </button>
              ))}
            </div>
            <Search
              value={query}
              onChange={setQuery}
              placeholder="Search communities or local governments"
            />
            </div>
          </section>
          <section aria-label="Communities by state">
          {databaseStatus !== "connected" && <p className={styles.placeNotice} role="status">{databaseStatus === "loading" ? "Loading communities…" : "Could not load communities. Check your connection and refresh."}</p>}
          <div className={styles.stateList}>
            {["Lagos", "Ogun", "Ekiti", "Ondo", "Osun", "Oyo"]
              .map((name) => ({ name, items: communities.filter((item) => (item.state ?? "Lagos") === name) }))
              .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name))
              .filter(({ name, items }) => !needle || name.toLowerCase().includes(needle) || items.some((item) => communityResults.includes(item)) || (southwestLgas[name] ?? []).some((lga) => lga.toLowerCase().includes(needle)))
              .map(({ name, items }) => <details className={styles.stateGroup} key={name}>
                <summary><strong>{name} State</strong><span>{items.length} {items.length === 1 ? "community" : "communities"}</span></summary>
                {southwestLgas[name] ? communityGroups(communityResults.filter((item) => (item.state ?? "Lagos") === name), !name.toLowerCase().includes(needle) || !needle, name) : <p className={styles.groupEmpty}>No communities added yet.</p>}
              </details>)}

          </div>
          </section>
        </>
      )}

      {section === "preferences" && (
        <>
          <div className={styles.sectionToolbar}>
            <Search
              value={query}
              onChange={setQuery}
              placeholder="Search preferences"
            />
            <label className={styles.selectControl}>
              <select
                aria-label="Preference category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option>All categories</option>
                {Array.from(
                  new Set(preferences.map(({ category }) => category)),
                ).map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
              <AdminIcon name="chevron" size={15} />
            </label>
            <span className={styles.resultCount}>
              {enabled.length} active / {preferences.length} total
            </span>
          </div>
          {preferenceResults.length ? (
            <div className={styles.preferenceCategories}>
              {Array.from(new Set(preferenceResults.map((item) => item.category))).sort((a, b) => preferenceCategories.findIndex((c) => c.name === a) - preferenceCategories.findIndex((c) => c.name === b)).map((categoryName) => {
                const items = preferenceResults.filter((item) => item.category === categoryName);
                return (
                  <details className={styles.communityGroup} key={categoryName} data-category={categoryDetails(categoryName)?.icon}>
                    <summary className={styles.categorySummary}><span className={styles.categoryIcon}><AdminIcon name={categoryDetails(categoryName)?.icon ?? "preferences"} size={20} /></span><span className={styles.categoryTitle}><strong>{categoryName}</strong><small>{categoryDetails(categoryName)?.description}</small></span><span className={styles.categoryCount}>{items.length} {items.length === 1 ? "preference" : "preferences"}</span></summary>
                    <IncrementalList key={`${categoryName}:${query}:${category}`} items={items}>{(visible) => <div className={styles.communityGrid}>
                      {visible.map((preference) => {
                        const count = communities.filter(({ scores }) => scores[preference.id] != null).length;
                        return (
                          <article key={preference.id} className={`${styles.communityCard} ${styles.preferenceCategoryCard} ${!preference.enabled ? styles.preferencePaused : ""}`}>
                            <div className={styles.communityCardTop}>
                              <button className={styles.communityName} onClick={() => setEditor({ kind: "preference", id: preference.id })}>
                                <span><strong>{preference.label}</strong><small>{preference.enabled ? "Active" : "Paused"}</small></span>
                              </button>
                              <button type="button" role="switch" aria-checked={preference.enabled} aria-label={`Enable ${preference.label}`} className={styles.switch} onClick={() => savePreference({ ...preference, enabled: !preference.enabled })}><span /></button>
                            </div>
                            <div className={styles.communityCardFooter}>
                              <span>{count} of {communities.length} communities</span>
                              <button type="button" className={styles.textLink} onClick={() => setEditor({ kind: "preference", id: preference.id })} aria-label={`Edit ${preference.label}`}>Edit <AdminIcon name="arrow" size={15} /></button>
                            </div>
                          </article>
                        );
                      })}
                    </div>}</IncrementalList>
                  </details>
                );
              })}
            </div>
          ) : (
            <section className={styles.panel}><Empty text="No preferences found" /></section>
          )}
        </>
      )}

      {section === "map-data" && (
        <>
          <section className={styles.mapToolbar} aria-label="Map filters">
            <div className={styles.mapToolbarHeader}><div><h2>Explore map data</h2></div>
              <label className={styles.checkboxLabel}><input type="checkbox" checked={includeDrafts} onChange={(event) => updateComparison({ ...comparison.current, includeDrafts: event.target.checked })} />Include drafts</label>
            </div>
            <div className={styles.mapDataControls}>
              {heatIds.map((id) => <button key={id} className={styles.selectedChip} onClick={() => toggleHeat(id)} aria-label={`Remove ${preferences.find((item) => item.id === id)?.label} from preview`}>{preferences.find((item) => item.id === id)?.label}<AdminIcon name="close" size={13} /></button>)}
              <button type="button" className={styles.mapAddPreference} aria-expanded={choosingMapPreferences} aria-controls="map-preference-picker" onClick={() => setChoosingMapPreferences((open) => !open)}>{choosingMapPreferences ? "Done" : "+ add"}</button>
              {heatIds.length > 0 && <button type="button" className={styles.mapAddPreference} onClick={() => updateComparison({ ...comparison.current, preferences: [] })}>Reset</button>}
            </div>
            {choosingMapPreferences && <div id="map-preference-picker" className={styles.mapPreferencePicker} role="group" aria-label="Choose map preferences">
              {enabled.map(({ id, label }) => <button key={id} type="button" className={styles.mapPreferenceOption} aria-pressed={heatIds.includes(id)} onClick={() => toggleHeat(id)}>{label}</button>)}
            </div>}
          </section>
          <div className={styles.mapWorkspace}>
            <section className={styles.mapCanvas} aria-label={`${mapState} community map`}>
              <div className={styles.mapCanvasHeading}><div><strong>{mapState} State</strong><span>{visibleCommunities.length} {visibleCommunities.length === 1 ? "community" : "communities"} shown</span></div><span className={styles.mapPreviewTag}>Preview</span></div>
              <div ref={mapContainer} className={styles.mapInteraction}><div inert={!mapInteractive}><MapDataMap state={mapState} communities={visibleCommunities} selected={heatIds} active={activeCommunity} onSelect={setCommunityId} onRate={(community) => router.push(`/admin/communities/${encodeURIComponent(community.id)}/scores`)} /></div>{!mapInteractive && <button type="button" className={styles.mapInteractionOverlay} onClick={() => setMapInteractive(true)}><span>Click to interact with the map</span></button>}</div>
              <div className={styles.mapKey}><span>Low <i className={styles.mapScoreGradient} /> High</span></div>
            </section>
            <section className={styles.mapInspectorCard} aria-label="Community details">
              <div className={styles.mapInspectorHeading}><div><h2>Community details</h2></div></div>
              {activeCommunity ? <>
                <div className={styles.comparePickerControl} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInspectorOpen(false); }}><span className={styles.comparePickerLabel}>Community</span><button type="button" className={styles.comparePickerButton} aria-expanded={inspectorOpen} onClick={() => { setInspectorQuery(""); setInspectorOpen(!inspectorOpen); }}><span>{activeCommunity.name} · {activeCommunity.area}</span><AdminIcon name="chevron" size={16} /></button>{inspectorOpen && <div className={styles.compareDropdown}><label className={styles.compareDropdownSearch}><AdminIcon name="search" size={16} /><input type="search" autoFocus value={inspectorQuery} onChange={(event) => setInspectorQuery(event.target.value)} placeholder="Search communities" aria-label="Search communities" /></label><div className={styles.compareDropdownList}><IncrementalList key={inspectorQuery} items={visibleCommunities.filter((item) => (item.name + " " + item.area).toLowerCase().includes(inspectorQuery.toLowerCase()))}>{(items) => items.map((item) => <button type="button" className={styles.compareDropdownOption} key={item.id} onClick={() => { setCommunityId(item.id); setInspectorOpen(false); }}>{item.name} · {item.area}</button>)}</IncrementalList></div></div>}</div>
                <div className={styles.inspectorTitle}><div><h3>{activeCommunity.name}</h3><p>{activeCommunity.area}, {mapState}</p></div><Status value={activeCommunity.status} /></div>

                {activeCommunity.dataKind === "demo" && <p className={styles.compareDemo}>Simulated data</p>}
                <div className={styles.inspectorScores}>{heatIds.length ? heatIds.map((id) => <div key={id}><span>{preferences.find((item) => item.id === id)?.label}</span><strong>{activeCommunity.scores[id] == null ? "Unknown" : `${activeCommunity.scores[id]}/100`}</strong></div>) : <p>No preferences selected.</p>}</div>
                <button className={styles.primaryButton} onClick={() => router.push(`/admin/communities/${encodeURIComponent(activeCommunity.id)}/scores`)}><AdminIcon name="edit" size={15} />Edit scores</button>
                <button className={styles.textButton} disabled={busy} onClick={() => changePublication(activeCommunity)}>{activeCommunity.status === "draft" ? "Publish" : "Unpublish"}<AdminIcon name="arrow" size={15} /></button>
                {activeCommunity.published && activeCommunity.status === "draft" && <button className={styles.textButton} disabled={busy} onClick={() => unpublishCommunity(activeCommunity.id)}>Unpublish current version</button>}
              </> : <p className={styles.mapEmpty}>{databaseStatus === "loading" ? "Loading communities…" : "No communities to show. Include drafts or add a community."}</p>}
            </section>
          </div>
          <p className={styles.mapPreviewNote}>Published score changes appear on the map.</p>
          <section ref={compareSectionRef} tabIndex={-1} className={styles.compareSection} aria-labelledby="compare-title">
            <div className={styles.mapSectionHeading}>
              <div><h2 id="compare-title">Compare communities</h2></div>
              <div className={styles.compareActions}>
              {hasComparison && <button type="button" className={styles.compareReset} onClick={() => { setOpenComparePicker(null); updateComparison({ ...comparison.current, ids: ["", ""] }); }}>Reset</button>}
              <details className={styles.compareInfo}>
                <summary title="How comparison works"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".85" fill="currentColor" stroke="none" /></svg><span>How it works</span></summary>
                <div><strong>How comparison works</strong><p>The aggregate is the equal-weight average of the selected preferences with scores. Unknown scores are excluded; check the coverage count.</p><p>Ratings: Very poor = 0, Poor = 25, Fair = 50, Good = 75, Excellent = 100. Other scores use the nearest rating label.</p><p>Comparisons use the latest available scores.</p></div>
              </details>
              </div>
            </div>
            <div className={styles.compareSelectors}>
              {compareIds.map((id, index) => {
                const selected = visibleCommunities.find((community) => community.id === id);
                const options = visibleCommunities.filter((community) => `${community.name} ${community.area}`.toLowerCase().includes(compareQuery.trim().toLowerCase()));
                const isOpen = openComparePicker === index;
                return <div className={styles.comparePickerControl} key={index} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenComparePicker(null); }} onKeyDown={(event) => { if (event.key === "Escape") { setOpenComparePicker(null); event.currentTarget.querySelector<HTMLButtonElement>("button")?.focus(); } }}>
                  <span className={styles.comparePickerLabel}>{index === 0 ? "First community" : "Second community"}</span>
                  <button type="button" className={styles.comparePickerButton} aria-expanded={isOpen} aria-controls={`compare-options-${index}`} onClick={() => { setCompareQuery(""); setOpenComparePicker(isOpen ? null : index); }}>
                    <span>{selected ? `${selected.name} · ${selected.area}` : "Select a community"}</span><AdminIcon name="chevron" size={16} />
                  </button>
                  {isOpen && <div className={styles.compareDropdown} id={`compare-options-${index}`}>
                    <label className={styles.compareDropdownSearch}><AdminIcon name="search" size={16} /><input type="search" autoFocus value={compareQuery} onChange={(event) => setCompareQuery(event.target.value)} placeholder="Search communities" aria-label={index === 0 ? "Search first community" : "Search second community"} /></label>
                    <div className={styles.compareDropdownList} aria-label="Community choices">
                      <IncrementalList key={`${index}:${compareQuery}`} items={[...options].sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name))}>{(visible) => Array.from(new Set(visible.map((community) => community.area))).map((area) => (
                        <section key={area} aria-label={`${area} local government`}>
                          <h3 className={styles.compareDropdownGroup}>{area}</h3>
                          {visible.filter((community) => community.area === area).map((community) => <button type="button" key={community.id} disabled={community.id === compareIds[1 - index]} className={styles.compareDropdownOption} onClick={() => { updateComparison({ ...comparison.current, ids: index === 0 ? [community.id, compareIds[1]] : [compareIds[0], community.id] }); setOpenComparePicker(null); }}><span>{community.name}</span></button>)}
                        </section>
                      ))}</IncrementalList>
                      {!options.length && <p className={styles.compareDropdownEmpty}>No communities found.</p>}
                    </div>
                  </div>}
                </div>;
              })}
            </div>
            {compareIds.every((id) => visibleCommunities.some((community) => community.id === id)) ? (
              heatIds.length ? <div className={styles.compareResults}>
                {compareIds.map((id) => {
                  const community = visibleCommunities.find((item) => item.id === id)!;
                  const result = preferenceAggregate(community, heatIds);
                  const aggregate = result.score;
                  return <article className={styles.compareResult} key={id}>
                    {community.dataKind === "demo" && <span className={styles.compareDemo}>Simulated data</span>}
                    <div className={styles.compareAggregate}>{aggregate === null ? "Unknown" : <>{aggregate}<span> / 100</span></>}</div>
                    <p className={styles.compareCoverage}>{result.count} of {result.total} selected preferences scored</p>
                    <details className={styles.compareDetails}><summary>Show more details</summary><div>{heatIds.map((preferenceId) => {
                      const score = community.scores[preferenceId];
                      return <div key={preferenceId}><span>{preferences.find((item) => item.id === preferenceId)?.label}</span><strong>{scoreLabel(score)}{score != null && Number.isFinite(score) ? ` (${score}/100)` : ""}</strong></div>;
                    })}</div></details>
                  </article>;
                })}
              </div> : <p className={styles.compareEmpty}>Select preferences above to compare their scores.</p>
            ) : null}
            {compareIds.every((id) => visibleCommunities.some((community) => community.id === id)) && heatIds.length > 0 && <p className={styles.compareMethod}>Equal-weight average of available scores; unknown preferences are excluded.</p>}
          </section>
          {comparison.history.length > 0 && <section className={styles.comparisonHistory} aria-labelledby="history-title">
            <div className={styles.mapSectionHeading}><div><h2 id="history-title">Comparison history</h2></div></div>
            <div className={styles.comparisonHistoryList}>
              {comparison.history.map((entry) => {
                const availableItems = entry.includeDrafts ? communities : publishedCommunities;
                const available = entry.ids.every((id) => availableItems.some((item) => item.id === id));
                return <div className={styles.comparisonHistoryRow} key={entry.key}>
                  <button type="button" className={styles.comparisonHistoryOpen} disabled={!available} onClick={() => {
                    if (!comparison.restore(entry)) { notify("Could not restore comparison."); return; }
                    setOpenComparePicker(null);
                    requestAnimationFrame(() => { compareSectionRef.current?.focus({ preventScroll: true }); compareSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); });
                  }}>
                    <strong>{entry.names[0]} <span> / </span> {entry.names[1]}</strong>
                    <small>{entry.preferences.length} {entry.preferences.length === 1 ? "preference" : "preferences"} · {new Date(entry.savedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{!available ? " · Community unavailable" : ""}</small>
                  </button>
                  <button type="button" className={styles.comparisonHistoryClear} aria-label={`Clear comparison ${entry.names[0]} and ${entry.names[1]}`} onClick={() => { if (!comparison.remove(entry.key)) notify("Could not remove comparison."); }}>Clear</button>
                </div>;
              })}
            </div>
            <p className={styles.compareMethod}>Reopened comparisons use current scores.</p>
          </section>}
          <section className={styles.mapCommunitySection}><div className={styles.mapSectionHeading}><div><h2>Community data</h2></div><Link href="/admin/communities" className={styles.textLink}>Manage communities <AdminIcon name="arrow" size={15} /></Link></div>{communityGroups(communities)}</section>
        </>
      )}

      {section === "feedback" && (
        <section className={`${styles.panel} ${styles.inboxPanel}`}>
          <div className={styles.toolbar}>
            <div className={styles.tabs} aria-label="Feedback status">
              {["all", "new", "reviewed", "resolved"].map((status) => (
                <button
                  key={status}
                  className={feedbackFilter === status ? styles.tabActive : ""}
                  aria-pressed={feedbackFilter === status}
                  onClick={() => setFeedbackFilter(status)}
                >
                  {status === "all"
                    ? "All messages"
                    : status[0].toUpperCase() + status.slice(1)}
                  {status === "new" && <span>{unread.length}</span>}
                </button>
              ))}
            </div>
            <Search
              value={query}
              onChange={setQuery}
              placeholder="Search feedback"
            />
          </div>
          {feedbackResults.length ? (
            <div className={styles.inboxGrid}>
              <div className={styles.messageList} aria-label="Messages">
                <IncrementalList key={`${query}:${feedbackFilter}`} items={feedbackResults}>{(visible) => visible.map((item) => (
                  <button
                    key={item.id}
                    className={`${styles.messageItem} ${activeFeedback?.id === item.id ? styles.messageActive : ""}`}
                    onClick={() => setFeedbackId(item.id)}
                    aria-pressed={activeFeedback?.id === item.id}
                  >
                    <span className={styles.feedbackAvatar}>
                      {item.name[0]}
                    </span>
                    <span className={styles.messageExcerpt}>
                      <strong>
                        {item.name}
                        <small>{item.date}</small>
                      </strong>
                      <span>{item.message}</span>
                      <span className={styles.messageState}>
                        {item.status === "new" && <i />}{" "}
                        {item.status[0].toUpperCase() + item.status.slice(1)}
                      </span>
                    </span>
                  </button>
                ))}</IncrementalList>
              </div>
              {activeFeedback && (
                <article className={styles.messageDetail}>
                  <div className={styles.messageDetailHeader}>
                    <span className={styles.feedbackAvatar}>
                      {activeFeedback.name[0]}
                    </span>
                    <div>
                      <h2>{activeFeedback.name}</h2>

                    </div>
                    <Status value={activeFeedback.status} />
                  </div>
                  <div className={styles.messageBody}>
                    <span className={styles.eyebrow}>
                      FEEDBACK · {activeFeedback.date.toUpperCase()}
                    </span>
                    <p>{activeFeedback.message}</p>
                  </div>
                  <div className={styles.messageActions}>
                    {activeFeedback.status !== "reviewed" &&
                      feedbackStatusButton(
                        activeFeedback,
                        "reviewed",
                        "Mark reviewed",
                      )}
                    {activeFeedback.status !== "resolved" &&
                      feedbackStatusButton(
                        activeFeedback,
                        "resolved",
                        "Resolve",
                      )}
                    {activeFeedback.status !== "new" && (
                      <button
                        className={styles.textButton}
                        onClick={() =>
                          setFeedbackStatus(activeFeedback.id, "new")
                        }
                      >
                        Mark as new
                      </button>
                    )}
                  </div>
                </article>
              )}
            </div>
          ) : (
            <Empty
              text={feedbackError || (feedbackLoading ? "Loading feedback…" : feedback.length ? "No messages found" : "No feedback yet")}
              hint={feedback.length ? "Try another search or filter." : ""}
            />
          )}
          {feedbackError && feedback.length > 0 && <p role="alert">{feedbackError}</p>}
          {feedbackHasMore && <div ref={feedbackSentinel} className={styles.tableFooter}><button type="button" disabled={feedbackLoading} onClick={() => void loadMoreFeedback()}>{feedbackLoading ? "Loading…" : "Load more"}</button></div>}
        </section>
      )}
      {editor && (
        <AdminEditor
          key={`${editor.kind}-${editor.id ?? "new"}`}
          editor={editor}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}
