"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { preferenceCategories, categoryDetails } from "@/lib/preference-categories";
import { preferenceAggregate, scoreLabel } from "@/lib/map-scoring";
import { lagosLgas } from "@/lib/lagos-lgas";
import {
  completeness,
  type AdminSection,
  type Community,
  type Feedback,
} from "@/lib/admin";
import { useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import AdminEditor, { type Editor } from "./AdminEditor";
import AdminMapPreview from "./AdminMapPreview";
import { useComparisonStorage, type ComparisonSettings } from "./comparisonStorage";
import styles from "./admin.module.css";
import IncrementalList from "@/components/IncrementalList";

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

export default function AdminDashboard({ section }: { section: AdminSection }) {
  const router = useRouter();
  const {
    communities,
    databaseStatus,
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
  const comparison = useComparisonStorage();
  const compareSectionRef = useRef<HTMLElement>(null);
  const selectedHeat = comparison.current.preferences;
  const [choosingMapPreferences, setChoosingMapPreferences] = useState(false);
  const [mapInteractive, setMapInteractive] = useState(false);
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
  const visibleCommunities = includeDrafts ? communities : published;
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
    if (
      community.status === "draft" &&
      (!community.source.trim() ||
        !Object.values(community.scores).some((value) => value != null))
    ) {
      notify("Add scores and a source before publishing.");
      return;
    }
    if (community.status === "draft") void publishCommunity(community.id);
    else void unpublishCommunity(community.id);
  }

  function communityTable(items: Community[], compact = false) {
    return (
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Community</th>
              {!compact && <th>Area</th>}
              <th>Data coverage</th>
              <th>Source</th>
              <th>Status</th>
              <th>
                <span className={styles.srOnly}>Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((community) => {
              const coverage = completeness(community, preferences);
              const count = enabled.filter(
                ({ id }) => community.scores[id] != null,
              ).length;
              return (
                <tr key={community.id}>
                  <td>
                    <button
                      className={styles.communityName}
                      onClick={() =>
                        router.push(`/admin/communities/${encodeURIComponent(community.id)}/edit`)
                      }
                    >
                      <span className={styles.communityIcon}>
                        <AdminIcon name="pin" size={16} />
                      </span>
                      <span>
                        <strong>{community.name}</strong>
                        {community.id.startsWith("db-") && <small>Review: {community.updated}</small>}
                        <small>
                          {compact ? community.area : "Lagos State"}
                        </small>
                      </span>
                    </button>
                  </td>
                  {!compact && (
                    <td className={styles.mutedCell}>{community.area}</td>
                  )}
                  <td>
                    <div className={styles.coverage}>
                      <div>
                        <span>{coverage}%</span>
                        <small>
                          {count}/{enabled.length} preferences
                        </small>
                      </div>
                      <span className={styles.coverageTrack}>
                        <span style={{ width: `${coverage}%` }} />
                      </span>
                    </div>
                  </td>
                  <td className={styles.mutedCell}>{community.source || "Not recorded"}</td>
                  <td>
                    <Status value={community.status} />
                  </td>
                  <td>
                    <button
                      className={styles.rowButton}
                      onClick={() =>
                        router.push(`/admin/communities/${encodeURIComponent(community.id)}/scores`)
                      }
                      aria-label={`Edit ${community.name} scores`}
                    >
                      <AdminIcon name="arrow" size={17} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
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
                <button className={styles.textLink} onClick={() => router.push(`/admin/communities/${encodeURIComponent(community.id)}/scores`)} aria-label={`Edit ${community.name} scores`}>Edit scores <AdminIcon name="arrow" size={15} /></button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  function communityGroups(items: Community[], filtered = false) {
    const groups = new Map<string, Community[]>(lagosLgas.map(([name]) => [name, []]));
    for (const community of items) {
      const name = community.area.trim() || "Unassigned";
      groups.set(name, [...(groups.get(name) ?? []), community]);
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
        <>
          <div className={styles.metrics}>
            {[
              {
                title: "Communities",
                value: communities.length,
                detail: `${published.length} published`,
                icon: "communities" as const,
                href: "/admin/communities",
              },
              {
                title: "Active preferences",
                value: enabled.length,
                detail: `${new Set(enabled.map(({ category }) => category)).size} categories`,
                icon: "preferences" as const,
                href: "/admin/preferences",
              },
              {
                title: "Awaiting review",
                value: drafts.length,
                detail: "Community drafts",
                icon: "map-data" as const,
                href: "/admin/map-data",
              },
              {
                title: "New feedback",
                value: unread.length,
                detail: `${feedback.length} messages in total`,
                icon: "feedback" as const,
                href: "/admin/feedback",
              },
            ].map((metric) => (
              <Link
                href={metric.href}
                className={styles.metric}
                key={metric.title}
              >
                <div className={styles.metricTitle}>
                  {metric.title}
                  <AdminIcon name={metric.icon} size={18} />
                </div>
                <strong>{String(metric.value).padStart(2, "0")}</strong>
                <span>
                  {metric.detail}
                  <AdminIcon name="external" size={15} />
                </span>
              </Link>
            ))}
          </div>
          <div className={styles.overviewGrid}>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Communities</h2>
                  <p>{communities.length} places in Lagos State</p>
                </div>
                <Link href="/admin/communities" className={styles.textLink}>
                  View all
                  <AdminIcon name="arrow" size={15} />
                </Link>
              </div>
              {communityTable(communities.slice(0, 4), true)}
              <Link
                className={styles.panelFooterLink}
                href="/admin/communities"
              >
                <AdminIcon name="plus" size={15} />
                Manage communities
              </Link>
            </section>
            <section className={`${styles.panel} ${styles.coveragePanel}`}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Map coverage</h2>

                </div>
                <span className={styles.smallTag}>Lagos</span>
              </div>
              <AdminMapPreview communities={published} />
              <div className={styles.mapSummary}>
                <div>
                  <span className={styles.orangeDot} />
                  {published.length} published
                  <span className={styles.grayDot} />
                  {drafts.length} drafts
                </div>
                <Link href="/admin/map-data" className={styles.textLink}>
                  Review data
                  <AdminIcon name="arrow" size={15} />
                </Link>
              </div>
            </section>
          </div>
          <div className={styles.lowerGrid}>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Preference coverage</h2>

                </div>
                <Link href="/admin/preferences" className={styles.textLink}>
                  Manage
                  <AdminIcon name="arrow" size={15} />
                </Link>
              </div>
              <div className={styles.preferenceCoverage}>
                {preferences.slice(0, 4).map(({ id, label }) => {
                  const count = communities.filter(
                    ({ scores }) => scores[id] != null,
                  ).length;
                  return (
                    <div key={id}>
                      <span>{label}</span>
                      <div className={styles.barTrack}>
                        <span
                          style={{
                            width: `${communities.length ? (count / communities.length) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <small>
                        {count}/{communities.length}
                      </small>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>Latest feedback</h2>
                  <p>{unread.length} unread messages</p>
                </div>
                <Link href="/admin/feedback" className={styles.textLink}>
                  Open inbox
                  <AdminIcon name="arrow" size={15} />
                </Link>
              </div>
              <div className={styles.recentFeedback}>
                {!feedback.length && (
                  <div className={styles.empty} style={{ minHeight: 140 }}>
                    <AdminIcon name="feedback" size={24} />
                    <span>No feedback yet</span>
                  </div>
                )}
                {feedback.slice(0, 2).map((item) => (
                  <Link href="/admin/feedback" key={item.id}>
                    <span className={styles.feedbackAvatar}>
                      {item.name.slice(0, 1)}
                    </span>
                    <div>
                      <strong>
                        {item.name}
                        <small>{item.date}</small>
                      </strong>
                      <p>{item.message}</p>
                    </div>
                    {item.status === "new" && (
                      <span className={styles.unreadDot} />
                    )}
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </>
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
          {databaseStatus !== "connected" && <p className={styles.placeNotice} role="status">{databaseStatus === "loading" ? "Loading communities…" : "Could not load communities. Start the Go API and refresh this page."}</p>}
          <div className={styles.stateList}>
            {[
              { name: "Lagos", count: communities.length },
              ...["Ekiti", "Ogun", "Ondo", "Osun", "Oyo"].map((name) => ({ name, count: 0 })),
            ]
              .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
              .filter(({ name }) => !needle || name.toLowerCase().includes(needle) || (name === "Lagos" && (communityResults.length > 0 || lagosLgas.some(([lga]) => lga.toLowerCase().includes(needle)))))
              .map(({ name, count }) => (
                <details className={styles.stateGroup} key={name}>
                  <summary><strong>{name} State</strong><span>{count} {count === 1 ? "community" : "communities"}</span></summary>
                  {name === "Lagos" ? (
                    communityResults.length || (statusFilter === "all" && (!needle || name.toLowerCase().includes(needle) || lagosLgas.some(([lga]) => lga.toLowerCase().includes(needle)))) ? (
                      communityGroups(communityResults, !name.toLowerCase().includes(needle) || !needle)
                    ) : <Empty text="No communities found" />
                  ) : <p className={styles.groupEmpty}>No communities added yet.</p>}
                </details>
              ))}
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
            <section className={styles.mapCanvas} aria-label="Lagos community map">
              <div className={styles.mapCanvasHeading}><div><strong>Lagos State</strong><span>{visibleCommunities.length} {visibleCommunities.length === 1 ? "community" : "communities"} shown</span></div><span className={styles.mapPreviewTag}>Preview</span></div>
              <div className={styles.mapInteraction}><div inert={!mapInteractive}><MapDataMap communities={visibleCommunities} selected={heatIds} active={activeCommunity} onSelect={setCommunityId} onRate={(community) => router.push(`/admin/communities/${encodeURIComponent(community.id)}/scores`)} /></div>{!mapInteractive ? <button type="button" className={styles.mapInteractionOverlay} onClick={() => setMapInteractive(true)}><span>Click to interact with the map</span></button> : <button type="button" className={styles.mapInteractionDone} onClick={() => setMapInteractive(false)}>Done with map</button>}</div>
              <div className={styles.mapKey}><span>Low <i className={styles.mapScoreGradient} /> High</span></div>
            </section>
            <section className={styles.mapInspectorCard} aria-label="Community details">
              <div className={styles.mapInspectorHeading}><div><h2>Community details</h2></div></div>
              {activeCommunity ? <>
                <label className={styles.field}>Community<select aria-label="Preview community" value={activeCommunity.id} onChange={(event) => setCommunityId(event.target.value)}>{visibleCommunities.map(({ id, name, area }) => <option key={id} value={id}>{name} · {area}</option>)}</select></label>
                <div className={styles.inspectorTitle}><div><h3>{activeCommunity.name}</h3><p>{activeCommunity.area}, Lagos</p></div><Status value={activeCommunity.status} /></div>

                {activeCommunity.dataKind === "demo" && <p className={styles.compareDemo}>Simulated data</p>}
                <div className={styles.inspectorScores}>{heatIds.length ? heatIds.map((id) => <div key={id}><span>{preferences.find((item) => item.id === id)?.label}</span><strong>{activeCommunity.scores[id] == null ? "Unknown" : `${activeCommunity.scores[id]}/100`}</strong></div>) : <p>No preferences selected.</p>}</div>
                <button className={styles.primaryButton} onClick={() => router.push(`/admin/communities/${encodeURIComponent(activeCommunity.id)}/scores`)}><AdminIcon name="edit" size={15} />Edit scores</button>
                <button className={styles.textButton} disabled={busy} onClick={() => changePublication(activeCommunity)}>{activeCommunity.status === "draft" ? "Publish in preview" : "Unpublish"}<AdminIcon name="arrow" size={15} /></button>
                {activeCommunity.published && activeCommunity.status === "draft" && <button className={styles.textButton} disabled={busy} onClick={() => unpublishCommunity(activeCommunity.id)}>Unpublish current version</button>}
              </> : <p className={styles.mapEmpty}>{databaseStatus === "loading" ? "Loading communities…" : "No communities to show. Include drafts or add a community."}</p>}
            </section>
          </div>
          <p className={styles.mapPreviewNote}>Preview only. Browser-saved scores do not update the published map.</p>
          <section ref={compareSectionRef} tabIndex={-1} className={styles.compareSection} aria-labelledby="compare-title">
            <div className={styles.mapSectionHeading}>
              <div><h2 id="compare-title">Compare communities</h2></div>
              <div className={styles.compareActions}>
              {hasComparison && <button type="button" className={styles.compareReset} onClick={() => { setOpenComparePicker(null); updateComparison({ ...comparison.current, ids: ["", ""] }); }}>Reset</button>}
              <details className={styles.compareInfo}>
                <summary title="How comparison works"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".85" fill="currentColor" stroke="none" /></svg><span>How it works</span></summary>
                <div><strong>How comparison works</strong><p>The aggregate is the equal-weight average of the selected preferences with scores. Unknown scores are excluded; check the coverage count.</p><p>Ratings: Very poor = 0, Poor = 25, Fair = 50, Good = 75, Excellent = 100. Other scores use the nearest rating label.</p><p>Scores and comparisons are stored in this browser.</p></div>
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
                    <strong>{entry.names[0]} <span>vs</span> {entry.names[1]}</strong>
                    <small>{entry.preferences.length} {entry.preferences.length === 1 ? "preference" : "preferences"} · {new Date(entry.savedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{!available ? " · Community unavailable" : ""}</small>
                  </button>
                  <button type="button" className={styles.comparisonHistoryClear} aria-label={`Clear comparison ${entry.names[0]} and ${entry.names[1]}`} onClick={() => { if (!comparison.remove(entry.key)) notify("Could not remove comparison."); }}>Clear</button>
                </div>;
              })}
            </div>
            <p className={styles.compareMethod}>History is saved in this browser. Reopened comparisons use current scores.</p>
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
                      <span>{activeFeedback.email}</span>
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
                  <p className={styles.messageSample}>
                    Sample message. Live feedback is not connected.
                  </p>
                </article>
              )}
            </div>
          ) : (
            <Empty
              text={feedback.length ? "No messages found" : "No feedback yet"}
              hint={feedback.length ? "Try another search or filter." : ""}
            />
          )}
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
