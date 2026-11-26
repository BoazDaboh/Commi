"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { preferences as scorePreferences } from "@/lib/preferences";
import { fetchCommunities } from "@/lib/community-api";
import { createClient } from "@/lib/supabase/client";
import type {
  AdminWorkspace,
  Community,
  Feedback,
  Preference,
} from "@/lib/admin";

type AdminStore = AdminWorkspace & {
  saveCommunity: (community: Community) => Promise<boolean>;
  saveScoresPreview: (community: Community) => Promise<boolean>;
  savePreference: (preference: Preference) => Promise<boolean>;
  publishCommunity: (id: string) => Promise<boolean>;
  unpublishCommunity: (id: string) => Promise<boolean>;
  deleteCommunity: (id: string) => Promise<boolean>;
  setFeedbackStatus: (
    id: string,
    status: Feedback["status"],
  ) => Promise<boolean>;
  databaseStatus: "loading" | "connected" | "offline";
  notice: string;
  error: string;
  busy: boolean;
  notify: (message: string) => void;
};
const Context = createContext<AdminStore | null>(null);

export function AdminProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial: AdminWorkspace;
}) {
  const [workspace, setWorkspace] = useState<AdminWorkspace>(() => ({ ...initial, communities: [], publishedCommunities: [] }));
  const [databaseStatus, setDatabaseStatus] = useState<AdminStore["databaseStatus"]>("loading");
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!["localhost", "127.0.0.1"].includes(window.location.hostname)) throw new Error("Local API only");
      return fetchCommunities(controller.signal);
    })
      .then((rows: { id: number; name: string; area: string; latitude: number; longitude: number; source: string; review_status: string }[]) => {
        if (!Array.isArray(rows)) throw new Error("Invalid response");
        const communities: Community[] = rows.map((row) => {
          let saved: { scores?: Record<string, number | null>; source?: string; dataKind?: "demo" | "research" } = {};
          try {
            const key = `commi-scores-db-${row.id}`;
            const existing = localStorage.getItem(key);
            if (existing) {
              saved = JSON.parse(existing);
            } else if (row.area.trim().toLowerCase() === "agege") {
              const scores: Record<string, number> = {};
              for (const preference of scorePreferences) {
                const hash = Array.from(`${row.id}:${preference.id}`).reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 2166136261);
                scores[preference.id] = (hash % 5) * 25;
              }
              saved = { scores, source: "Simulated values for comparison testing; not research data.", dataKind: "demo" };
              localStorage.setItem(key, JSON.stringify(saved));
            }
          } catch { /* Browser storage unavailable or invalid. */ }
          return {
            id: `db-${row.id}`, name: row.name, area: row.area,
            latitude: row.latitude, longitude: row.longitude,
            source: typeof saved.source === "string" ? saved.source : row.source, updated: row.review_status.replaceAll("_", " "),
            status: "draft", scores: saved.scores && typeof saved.scores === "object" ? saved.scores : {}, dataKind: saved.dataKind === "demo" ? "demo" : "research", published: false,
          };
        });
        setWorkspace((state) => ({ ...state, communities, publishedCommunities: [] }));
        setDatabaseStatus("connected");
      })
      .catch(() => { if (!controller.signal.aborted) setDatabaseStatus("offline"); });
    return () => controller.abort();
  }, []);
  const [notice, notify] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function complete(message: string) {
    notify(message + " Preview only.");
    return Promise.resolve(true);
  }
  return (
    <Context.Provider
      value={{
        ...workspace,
        databaseStatus,
        notice,
        error,
        busy,
        notify,
        async saveCommunity(community) {
          setError("");
          if (databaseStatus !== "connected") { setError("Start the local API and refresh before saving."); return false; }
          setBusy(true);
          try {
            const isExisting = community.id.startsWith("db-");
            const url = isExisting ? `http://127.0.0.1:8080/communities/${encodeURIComponent(community.id.slice(3))}` : "http://127.0.0.1:8080/communities";
            const { data: session } = await createClient().auth.getSession();
            if (!session.session?.access_token) throw new Error("Log in again before saving.");
            const response = await fetch(url, { method: isExisting ? "PUT" : "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.session.access_token}` }, body: JSON.stringify({ name: community.name, area: community.area, latitude: community.latitude, longitude: community.longitude }) });
            if (!response.ok) throw new Error(response.status === 404 || response.status === 405 ? "Restart the Go API to enable saving." : "Could not save community. Check the local API.");
            const row = await response.json();
            const saved: Community = { ...community, id: `db-${row.id}`, name: row.name, area: row.area, latitude: row.latitude, longitude: row.longitude, source: row.source, updated: row.review_status.replaceAll("_", " "), status: "draft", published: false };
            setWorkspace((state) => ({ ...state, communities: isExisting ? state.communities.map((item) => item.id === community.id ? saved : item) : [...state.communities, saved] }));
            notify("Community saved to local database.");
            return true;
          } catch (e) { setError(e instanceof Error ? e.message : "Could not save community."); return false; }
          finally { setBusy(false); }
        },
        saveScoresPreview(community) {
          try {
            localStorage.setItem(`commi-scores-${community.id}`, JSON.stringify({ scores: community.scores, source: community.source, dataKind: community.dataKind }));
            setError("");
            setWorkspace((state) => ({ ...state, communities: state.communities.map((item) => item.id === community.id ? community : item) }));
            return Promise.resolve(true);
          } catch {
            setError("Could not save in this browser. Please check your browser storage settings.");
            return Promise.resolve(false);
          }
        },
        savePreference(preference) {
          setWorkspace((state) => ({
            ...state,
            preferences: state.preferences.some(
              ({ id }) => id === preference.id,
            )
              ? state.preferences.map((item) =>
                  item.id === preference.id ? preference : item,
                )
              : [...state.preferences, preference],
          }));
          return complete("Preference updated.");
        },
        publishCommunity(id) {
          const community = workspace.communities.find(
            (item) => item.id === id,
          );
          if (
            !community ||
            !community.source.trim() ||
            !Object.values(community.scores).some((value) => value != null)
          ) {
            notify("Add scores and a source first.");
            return Promise.resolve(false);
          }
          const snapshot: Community = {
            ...community,
            scores: { ...community.scores },
            status: "published",
            published: true,
          };
          setWorkspace((state) => ({
            ...state,
            communities: state.communities.map((item) =>
              item.id === id ? snapshot : item,
            ),
            publishedCommunities: [
              ...state.publishedCommunities.filter((item) => item.id !== id),
              snapshot,
            ],
          }));
          return complete("Published in the dashboard.");
        },
        unpublishCommunity(id) {
          setWorkspace((state) => ({
            ...state,
            communities: state.communities.map((item) =>
              item.id === id
                ? { ...item, status: "draft", published: false }
                : item,
            ),
            publishedCommunities: state.publishedCommunities.filter(
              (item) => item.id !== id,
            ),
          }));
          return complete("Unpublished in the dashboard.");
        },
        deleteCommunity() {
          setError("Deleting database records is not available yet.");
          return Promise.resolve(false);
        },
        setFeedbackStatus(id, status) {
          setWorkspace((state) => ({
            ...state,
            feedback: state.feedback.map((item) =>
              item.id === id ? { ...item, status } : item,
            ),
          }));
          return complete("Feedback updated.");
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAdmin() {
  const context = useContext(Context);
  if (!context) throw new Error("Admin components need AdminProvider.");
  return context;
}
