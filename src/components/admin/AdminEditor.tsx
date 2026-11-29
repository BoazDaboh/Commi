"use client";

import { southwestLgas } from "@/lib/southwest-lgas";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { preferenceCategories, categoryDetails } from "@/lib/preference-categories";
import type { Community, Preference } from "@/lib/admin";
import { useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import styles from "./admin.module.css";

export type Editor =
  | { kind: "community"; id?: string }
  | { kind: "preference"; id?: string }
  | { kind: "scores"; id: string };

function Drawer({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { error: serverError } = useAdmin();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    if (dialog && document.activeElement === dialog.querySelector('[aria-label^="Close"]')) {
      dialog.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    }
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          )
            onClose();
        }
      }}
      aria-labelledby="editor-title"
      aria-describedby="editor-subtitle"
    >
      <div className={styles.drawerHeader}>
        <div>
          <span className={styles.eyebrow}>WORKSPACE</span>
          <h2 id="editor-title" tabIndex={-1}>{title}</h2>
          <p id="editor-subtitle">{subtitle}</p>
        </div>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Close editor"
          onClick={onClose}
        >
          <AdminIcon name="close" size={20} />
        </button>
      </div>
      {serverError && (
        <p
          className={styles.formError}
          role="alert"
          style={{ margin: "16px 26px 0" }}
        >
          {serverError}
        </p>
      )}
      {children}
    </dialog>
  );
}

export function CommunityForm({
  community,
  onClose,
}: {
  community?: Community;
  onClose: () => void;
}) {
  const { saveCommunity, busy } = useAdmin();
  const [error, setError] = useState("");
  const [state, setState] = useState(community?.state ?? "Lagos");
  const lgas: readonly string[] = southwestLgas[state] ?? [];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    if (!name) {
      setError("Enter a community name.");
      return;
    }
    const area = String(data.get("area")).trim();
    if (!area) {
      setError("Enter a local government area.");
      return;
    }
    const saved = await saveCommunity({
      id: community?.id ?? crypto.randomUUID(),
      name,
      area,
      state,
      latitude: Number(data.get("latitude")),
      longitude: Number(data.get("longitude")),
      status: community?.status ?? "draft",
      scores: community?.scores ?? {},
      source: community?.source ?? "",
      updated: "Just now",
      dataKind: community?.dataKind ?? "research",
      published: community?.published ?? false,
    });
    if (saved) onClose();
  }
  return (
    <form onSubmit={submit} className={styles.drawerForm}>
      <div className={styles.drawerFields}>
        <label className={styles.field}>
          Community name
          <input
            name="name"
            placeholder="e.g. Ikeja GRA"
            defaultValue={community?.name}
            required
            maxLength={80}
            autoFocus
          />
        </label>
        <label className={styles.field}>
          Local government area
          <select key={state} name="area" defaultValue={community?.state === state ? community.area : ""} required>
            <option value="">Select local government</option>
            {community?.area && !lgas.includes(community.area) && (
              <option value={community.area}>{community.area}</option>
            )}
            {lgas.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          State
          <select value={state} onChange={(event) => setState(event.target.value)}><option value="Lagos">Lagos</option><option value="Ogun">Ogun</option><option value="Oyo">Oyo</option><option value="Osun">Osun</option><option value="Ondo">Ondo</option><option value="Ekiti">Ekiti</option></select>
        </label>
        <div className={styles.fieldPair}>
          <label className={styles.field}>
            Latitude
            <input
              name="latitude"
              type="number"
              step="any"
              min="5"
              max="9.5"
              defaultValue={community?.latitude}
              placeholder="6.585"
              required
            />
          </label>
          <label className={styles.field}>
            Longitude
            <input
              name="longitude"
              type="number"
              step="any"
              min="2"
              max="7"
              defaultValue={community?.longitude}
              placeholder="3.354"
              required
            />
          </label>
        </div>
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.drawerFooter}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onClose}
        >
          Cancel
        </button>
        <button type="submit" disabled={busy} className={styles.primaryButton}>
          {community ? "Save changes" : "Add community"}
        </button>
      </div>
    </form>
  );
}

function PreferenceForm({
  preference,
  onClose,
}: {
  preference?: Preference;
  onClose: () => void;
}) {
  const { preferences, savePreference, busy } = useAdmin();
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const label = String(data.get("label")).trim();
    if (
      !label ||
      preferences.some(
        (item) =>
          item.id !== preference?.id &&
          item.label.toLowerCase() === label.toLowerCase(),
      )
    ) {
      setError("Use a unique preference name.");
      return;
    }
    const saved = await savePreference({
      id: preference?.id ?? crypto.randomUUID(),
      label,
      category: String(data.get("category")),
      enabled: data.get("enabled") === "on",
    });
    if (saved) onClose();
  }
  return (
    <form onSubmit={submit} className={styles.drawerForm}>
      <div className={styles.drawerFields}>
        <label className={styles.field}>
          Preference name
          <input
            name="label"
            placeholder="e.g. Reliable water"
            defaultValue={preference?.label}
            required
            maxLength={60}
            autoFocus
          />
        </label>
        <label className={styles.field}>
          Category
          <select
            name="category"
            aria-label="Category"
            defaultValue={preference?.category ?? preferenceCategories[0].name}
          >
            {preferenceCategories.map(({ name }) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <div className={styles.infoBlock}>
          <AdminIcon name="preferences" />
          <div>
            <strong>Higher means a better match</strong>
            <p>All scores use a 0 to 100 scale. Leave unverified data blank.</p>
          </div>
        </div>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={preference?.enabled ?? true}
          />
          Enable for users
        </label>
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.drawerFooter}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onClose}
        >
          Cancel
        </button>
        <button type="submit" disabled={busy} className={styles.primaryButton}>
          Save preference
        </button>
      </div>
    </form>
  );
}

export function ScoresForm({
  community,
}: {
  community: Community;
  onClose: () => void;
}) {
  const { preferences, saveScoresPreview, publishCommunity, unpublishCommunity } = useAdmin();
  const [publishing, setPublishing] = useState(false);
  const [scores, setScores] = useState<Record<string, number | null>>({ ...community.scores });
  const [source, setSource] = useState(community.source);
  const [saveState, setSaveState] = useState("Ready");
  const enabledPreferences = preferences.filter(({ enabled }) => enabled);
  const categories = Array.from(new Set(enabledPreferences.map(({ category }) => category))).sort((a, b) => preferenceCategories.findIndex((c) => c.name === a) - preferenceCategories.findIndex((c) => c.name === b));
  const choices = [
    { value: 0, label: "Very poor" },
    { value: 25, label: "Poor" },
    { value: 50, label: "Fair" },
    { value: 75, label: "Good" },
    { value: 100, label: "Excellent" },
  ];
  async function save(nextScores: Record<string, number | null>, nextSource: string) {
    setSaveState("Saving…");
    const saved = await saveScoresPreview({ ...community, scores: nextScores, source: nextSource, dataKind: "research", status: "draft" });
    setSaveState(saved ? "Saved to database" : "Could not save");
  }
  function choose(id: string, value: number | null) {
    const nextScores = { ...scores, [id]: value };
    setScores(nextScores);
    void save(nextScores, source);
  }
  return (
    <div className={styles.scorePage}>
      <div className={styles.scorePageContent}>
        <div className={styles.scorePageActions}><p className={styles.scoreSaveStatus} role="status">{saveState}{community.dataKind === "demo" ? " · Simulated scores" : ""}</p><button type="button" className={styles.primaryButton} disabled={publishing || saveState === "Saving…"} onClick={async () => { setPublishing(true); try { if (community.published) await unpublishCommunity(community.id); else await publishCommunity(community.id); } finally { setPublishing(false); } }}>{publishing ? "Please wait…" : community.published ? "Unpublish" : "Publish"}</button></div>
        <div className={styles.scoreLayout}>
        <div className={styles.scorePreferenceColumn}>

        {categories.map((category) => (
          <details className={`${styles.scoreCategory} ${styles.communityGroup}`} key={category} data-category={categoryDetails(category)?.icon}>
            <summary className={styles.categorySummary}>
              <span className={styles.categoryIcon}><AdminIcon name={categoryDetails(category)?.icon ?? "preferences"} size={20} /></span>
              <span className={styles.categoryTitle}><strong>{category}</strong><small>{categoryDetails(category)?.description}</small></span>
              <span className={styles.categoryCount}>{enabledPreferences.filter((item) => item.category === category && scores[item.id] != null).length} / {enabledPreferences.filter((item) => item.category === category).length} rated</span>
            </summary>
            <div className={styles.scoreCategoryContent}>
            {enabledPreferences.filter((preference) => preference.category === category).map(({ id, label }) => {
              const current = scores[id];
              const legacy = current != null && !choices.some(({ value }) => value === current);
              return (
                <fieldset className={styles.scoreChoiceField} key={id}>
                  <div className={styles.scoreChoiceHeading}>
                    <legend>{label}</legend>
                    <span>{current == null ? "Unknown" : `${current} / 100`}</span>
                  </div>
                  <div className={styles.scoreChoices}>
                    {choices.map(({ value, label: choiceLabel }) => (
                      <button key={value} type="button" className={styles.scoreChoice} aria-pressed={current === value} aria-label={`${label}: ${value}, ${choiceLabel}`} onClick={() => choose(id, current === value ? null : value)}>
                        <span><strong>{value}</strong><small>{choiceLabel}</small></span>
                      </button>
                    ))}
                  </div>
                  {legacy && <p className={styles.scoreLegacy}>Existing score: {current}. Choose a rating to change it.</p>}
                  {current != null && <button type="button" className={styles.scoreClear} onClick={() => choose(id, null)}>Clear rating</button>}
                </fieldset>
              );
            })}
            </div>
          </details>
        ))}
        {!enabledPreferences.length && <p className={styles.fieldHint}>Enable a preference to add scores.</p>}
        </div>
        <aside className={styles.scoreSourceSection} aria-label="Research note">
        <span className={styles.notePin} aria-hidden="true" />
        <label className={styles.field}>
          Research note
          <textarea
            name="source"
            rows={7}
            placeholder="Where did the data come from?"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            onBlur={() => { if (source !== community.source) void save(scores, source); }}
            maxLength={3000}
          />
        </label>

        </aside>
        </div>
      </div>
    </div>
  );
}

export default function AdminEditor({
  editor,
  onClose,
}: {
  editor: Editor;
  onClose: () => void;
}) {
  const { communities, preferences } = useAdmin();
  if (editor.kind === "preference") {
    const preference = preferences.find(({ id }) => id === editor.id);
    return (
      <Drawer
        title={preference ? "Edit preference" : "New preference"}
        subtitle="Manage what visitors can choose."
        onClose={onClose}
      >
        <PreferenceForm preference={preference} onClose={onClose} />
      </Drawer>
    );
  }
  const community = communities.find(({ id }) => id === editor.id);
  if (editor.kind === "scores" && community)
    return (
      <Drawer
        title={community.name}
        subtitle="Map data · Lagos State"
        onClose={onClose}
      >
        <ScoresForm community={community} onClose={onClose} />
      </Drawer>
    );
  return (
    <Drawer
      title={community ? "Edit community" : "New community"}
      subtitle="Add a place to your workspace."
      onClose={onClose}
    >
      <CommunityForm community={community} onClose={onClose} />
    </Drawer>
  );
}
