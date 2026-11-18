"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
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
          <h2 id="editor-title">{title}</h2>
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

function CommunityForm({
  community,
  onClose,
}: {
  community?: Community;
  onClose: () => void;
}) {
  const { communities, saveCommunity, deleteCommunity, busy } = useAdmin();
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    if (
      !name ||
      communities.some(
        (item) =>
          item.id !== community?.id &&
          item.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setError("Use a unique community name.");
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
      latitude: Number(data.get("latitude")),
      longitude: Number(data.get("longitude")),
      status: community?.status ?? "draft",
      scores: community?.scores ?? {},
      source: community?.source ?? "",
      updated: "Just now",
      dataKind: community?.dataKind ?? "demo",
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
          <input
            name="area"
            placeholder="e.g. Ikeja"
            defaultValue={community?.area}
            required
            maxLength={80}
          />
        </label>
        <label className={styles.field}>
          State
          <input value="Lagos State" readOnly />
        </label>
        <div className={styles.fieldPair}>
          <label className={styles.field}>
            Latitude
            <input
              name="latitude"
              type="number"
              step="any"
              min="6.366684"
              max="6.6967964"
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
              min="2.7059846"
              max="4.3509056"
              defaultValue={community?.longitude}
              placeholder="3.354"
              required
            />
          </label>
        </div>
        <p className={styles.fieldHint}>
          Enter Lagos coordinates. Boundary editing comes later.
        </p>
        {error && (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.drawerFooter}>
        {community && (
          <button
            type="button"
            disabled={busy}
            className={styles.textButton}
            style={{ marginRight: "auto", color: "var(--accent)" }}
            onClick={async () => {
              if (
                window.confirm(`Delete ${community.name} from this preview?`)
              ) {
                if (await deleteCommunity(community.id)) onClose();
              }
            }}
          >
            Delete
          </button>
        )}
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
            defaultValue={preference?.category ?? "Infrastructure"}
          >
            <option>Infrastructure</option>
            <option>Mobility</option>
            <option>Environment & amenities</option>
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
          Enable in this preview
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

function ScoresForm({
  community,
  onClose,
}: {
  community: Community;
  onClose: () => void;
}) {
  const { preferences, saveCommunity, busy } = useAdmin();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const scores = { ...community.scores };
    preferences
      .filter(({ enabled }) => enabled)
      .forEach(({ id }) => {
        const value = String(data.get(`score-${id}`) ?? "").trim();
        scores[id] = value === "" ? null : Number(value);
      });
    const saved = await saveCommunity({
      ...community,
      scores,
      source: String(data.get("source")).trim(),
      dataKind: String(data.get("dataKind")) as Community["dataKind"],
      status: "draft",
      updated: "Just now",
    });
    if (saved) onClose();
  }
  return (
    <form onSubmit={submit} className={styles.drawerForm}>
      <div className={styles.drawerFields}>
        <div className={styles.infoBlock}>
          <AdminIcon name="map-data" />
          <div>
            <strong>Interface preview</strong>
            <p>Changes stay in this tab and reset on refresh.</p>
          </div>
        </div>
        <label className={styles.field}>
          Data type
          <select
            name="dataKind"
            aria-label="Data type"
            defaultValue={community.dataKind}
          >
            <option value="demo">Demo data</option>
            <option value="research">Research data</option>
          </select>
        </label>
        <label className={styles.field}>
          Source or research note
          <textarea
            name="source"
            rows={2}
            placeholder="Where did the data come from?"
            defaultValue={community.source}
            maxLength={1000}
          />
        </label>
        <div className={styles.scoreEditorHeader}>
          <span>Preference</span>
          <span>Score / 100</span>
        </div>
        {preferences
          .filter(({ enabled }) => enabled)
          .map(({ id, label }) => (
            <label key={id} className={styles.scoreField}>
              <span>{label}</span>
              <input
                aria-label={`${label} score`}
                name={`score-${id}`}
                type="number"
                min="0"
                max="100"
                step="1"
                placeholder="Unknown"
                defaultValue={community.scores[id] ?? ""}
              />
            </label>
          ))}
        {!preferences.some(({ enabled }) => enabled) && (
          <p className={styles.fieldHint}>Enable a preference to add scores.</p>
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
          Save draft
        </button>
      </div>
    </form>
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
