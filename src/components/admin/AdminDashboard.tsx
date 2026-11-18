"use client";

import { useState } from "react";
import Link from "next/link";
import {
  completeness,
  matchScore,
  type AdminSection,
  type Community,
  type Feedback,
} from "@/lib/admin";
import { useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import AdminEditor, { type Editor } from "./AdminEditor";
import AdminMapPreview from "./AdminMapPreview";
import styles from "./admin.module.css";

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
  const {
    communities,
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
  const [selectedHeat, setSelectedHeat] = useState(["power", "roads"]);
  const [includeDrafts, setIncludeDrafts] = useState(true);
  const enabled = preferences.filter(({ enabled }) => enabled);
  const heatIds = selectedHeat.filter((id) =>
    enabled.some((preference) => preference.id === id),
  );
  const published = publishedCommunities;
  const drafts = communities.filter(({ status }) => status === "draft");
  const unread = feedback.filter(({ status }) => status === "new");
  const activeCommunity =
    communities.find(({ id }) => id === communityId) ?? communities[0];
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

  function toggleHeat(id: string) {
    setSelectedHeat((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
    );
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
                        setEditor({ kind: "community", id: community.id })
                      }
                    >
                      <span className={styles.communityIcon}>
                        <AdminIcon name="pin" size={16} />
                      </span>
                      <span>
                        <strong>{community.name}</strong>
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
                  <td>
                    <Status value={community.status} />
                  </td>
                  <td>
                    <button
                      className={styles.rowButton}
                      onClick={() =>
                        setEditor({ kind: "scores", id: community.id })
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
          <p>{headings[section].description}</p>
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
              setEditor({ kind: "scores", id: activeCommunity.id })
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
                  <p>Published communities</p>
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
                  <p>Communities with a recorded score</p>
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
        <section className={styles.panel}>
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
              placeholder="Search communities"
            />
          </div>
          {communityResults.length ? (
            communityTable(communityResults)
          ) : (
            <Empty text="No communities found" />
          )}
          <div className={styles.tableFooter}>
            <span>
              {communityResults.length} of {communities.length} communities
            </span>
            <span>Lagos State</span>
          </div>
        </section>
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
            <div className={styles.preferenceGrid}>
              {preferenceResults.map((preference) => {
                const count = communities.filter(
                  ({ scores }) => scores[preference.id] != null,
                ).length;
                return (
                  <article
                    key={preference.id}
                    className={`${styles.preferenceCard} ${!preference.enabled ? styles.preferenceDisabled : ""}`}
                  >
                    <div className={styles.preferenceTop}>
                      <span className={styles.preferenceIcon}>
                        <AdminIcon
                          name={
                            preference.category === "Mobility"
                              ? "arrow"
                              : preference.category === "Infrastructure"
                                ? "preferences"
                                : "pin"
                          }
                          size={20}
                        />
                      </span>
                      <button
                        role="switch"
                        aria-checked={preference.enabled}
                        aria-label={`Enable ${preference.label}`}
                        className={styles.switch}
                        onClick={() =>
                          savePreference({
                            ...preference,
                            enabled: !preference.enabled,
                          })
                        }
                      >
                        <span />
                      </button>
                    </div>
                    <button
                      className={styles.preferenceEdit}
                      onClick={() =>
                        setEditor({ kind: "preference", id: preference.id })
                      }
                    >
                      <h2>{preference.label}</h2>
                      <AdminIcon name="edit" size={15} />
                    </button>
                    <p>{preference.category}</p>
                    <div className={styles.preferenceBottom}>
                      <span>
                        {count} of {communities.length} communities
                      </span>
                      <span>{preference.enabled ? "Active" : "Paused"}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <section className={styles.panel}>
              <Empty text="No preferences found" />
            </section>
          )}
        </>
      )}

      {section === "map-data" && (
        <>
          <section className={`${styles.panel} ${styles.mapDataPanel}`}>
            <div className={styles.panelHeading}>
              <div>
                <h2>Match preview</h2>
                <p>Select preferences to compare scores.</p>
              </div>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={includeDrafts}
                  onChange={(event) => setIncludeDrafts(event.target.checked)}
                />
                Include drafts
              </label>
            </div>
            <div className={styles.mapDataControls}>
              {heatIds.map((id) => (
                <button
                  key={id}
                  className={styles.selectedChip}
                  onClick={() => toggleHeat(id)}
                  aria-label={`Remove ${preferences.find((item) => item.id === id)?.label} from preview`}
                >
                  {preferences.find((item) => item.id === id)?.label}
                  <AdminIcon name="close" size={13} />
                </button>
              ))}
              <label className={styles.addPreferenceSelect}>
                <select
                  aria-label="Add preview preference"
                  value=""
                  onChange={(event) => {
                    if (event.target.value) toggleHeat(event.target.value);
                  }}
                >
                  <option value="">+ Add preference</option>
                  {enabled
                    .filter(({ id }) => !heatIds.includes(id))
                    .map(({ id, label }) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className={styles.mapDataGrid}>
              <div className={styles.mapDataMap}>
                <AdminMapPreview
                  communities={includeDrafts ? communities : published}
                  selected={heatIds}
                  activeId={activeCommunity?.id}
                  onSelect={setCommunityId}
                />
                <div className={styles.previewLegend}>
                  <span>Lower match</span>
                  <span />
                  <span>Higher match</span>
                </div>
              </div>
              {activeCommunity && (
                <div className={styles.communityInspector}>
                  <label className={styles.field}>
                    Community
                    <select
                      aria-label="Preview community"
                      value={activeCommunity.id}
                      onChange={(event) => setCommunityId(event.target.value)}
                    >
                      {communities.map(({ id, name }) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={styles.inspectorTitle}>
                    <div>
                      <h3>{activeCommunity.name}</h3>
                      <p>{activeCommunity.area}, Lagos</p>
                    </div>
                    <Status value={activeCommunity.status} />
                  </div>
                  <div className={styles.matchScore}>
                    <strong>
                      {matchScore(activeCommunity, heatIds) ?? "?"}
                      <span>
                        {matchScore(activeCommunity, heatIds) !== null
                          ? "%"
                          : ""}
                      </span>
                    </strong>
                    <div>
                      <span>Preference match</span>
                      <small>
                        {!heatIds.length
                          ? "Select a preference"
                          : matchScore(activeCommunity, heatIds) === null
                            ? "Selected data is incomplete"
                            : "Equal weight per preference"}
                      </small>
                    </div>
                  </div>
                  <div className={styles.inspectorScores}>
                    {heatIds.map((id) => (
                      <div key={id}>
                        <span>
                          {preferences.find((item) => item.id === id)?.label}
                        </span>
                        <strong>
                          {activeCommunity.scores[id] ?? "Unknown"}
                        </strong>
                      </div>
                    ))}
                  </div>
                  <p className={styles.inspectorSource}>
                    {activeCommunity.source || "No source recorded"}
                  </p>
                  <button
                    className={styles.secondaryButton}
                    onClick={() =>
                      setEditor({ kind: "scores", id: activeCommunity.id })
                    }
                  >
                    <AdminIcon name="edit" size={15} />
                    Edit scores
                  </button>
                  <button
                    className={styles.textButton}
                    disabled={busy}
                    onClick={() => changePublication(activeCommunity)}
                  >
                    {activeCommunity.status === "draft"
                      ? "Publish in preview"
                      : "Unpublish"}
                    <AdminIcon name="arrow" size={15} />
                  </button>
                  {activeCommunity.published &&
                    activeCommunity.status === "draft" && (
                      <button
                        className={styles.textButton}
                        disabled={busy}
                        onClick={() => unpublishCommunity(activeCommunity.id)}
                      >
                        Unpublish current version
                      </button>
                    )}
                </div>
              )}
            </div>
            <div className={styles.previewDisclaimer}>
              Interface preview. Changes do not update the public map.
            </div>
          </section>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <div>
                <h2>Community data</h2>
                <p>Missing scores remain unknown.</p>
              </div>
            </div>
            {communityTable(communities)}
          </section>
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
                {feedbackResults.map((item) => (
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
                ))}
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
