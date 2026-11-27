"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { fetchCommunities } from "@/lib/community-api";
import { createClient } from "@/lib/supabase/client";
import { usePreferenceCatalog } from "@/components/PreferenceCatalog";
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
  feedbackLoading: boolean;
  feedbackHasMore: boolean;
  feedbackError: string;
  loadMoreFeedback: () => Promise<void>;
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
  const catalog = usePreferenceCatalog();
  const [workspace, setWorkspace] = useState<AdminWorkspace>(() => ({ ...initial, communities: [], publishedCommunities: [] }));
  const [databaseStatus, setDatabaseStatus] = useState<AdminStore["databaseStatus"]>("loading");
  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    let initialized = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        let communities = await fetchCommunities(controller.signal, true);
        const legacy = initialized ? [] : communities.flatMap((community) => {
          try {
            const saved = JSON.parse(localStorage.getItem(`commi-scores-${community.id}`) ?? "null");
            if (!saved || saved.dataKind === "demo" || String(saved.source ?? "").toLowerCase().includes("simulated") || !saved.scores || typeof saved.scores !== "object") return [];
            const scores = Object.fromEntries(Object.entries(saved.scores).filter(([, value]) => typeof value === "number" && [0,25,50,75,100].includes(value)));
            return [{ community_id: community.id, scores, source: typeof saved.source === "string" ? saved.source : "" }];
          } catch { return []; }
        });
        if (legacy.length) {
          const { error } = await createClient().from("community_assessments").upsert(legacy, { onConflict: "community_id", ignoreDuplicates: true });
          if (error) throw error;
          communities = await fetchCommunities(controller.signal, true);
        }
        if (controller.signal.aborted) return;
        setWorkspace((state) => ({ ...state, communities, publishedCommunities: communities.filter((item) => item.published).map((item) => ({ ...item, scores: item.publishedScores ?? {} })) }));
        initialized = true;
        setDatabaseStatus("connected");
      } catch { if (!controller.signal.aborted && !initialized) setDatabaseStatus("offline"); }
      finally { loading = false; }
    }
    void load();
    const refresh = () => { if (document.visibilityState === "visible" && !window.location.pathname.includes("/communities/")) void load(); };
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener("focus", refresh); controller.abort(); };
  }, []);
  const scoreSaveQueue = useRef(new Map<string, Promise<boolean>>());
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [feedbackHasMore, setFeedbackHasMore] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const feedbackOffset = useRef(0);
  const feedbackBusy = useRef(false);
  const feedbackAlive = useRef(true);
  const loadFeedback = useCallback(async (reset: boolean) => {
    if (feedbackBusy.current) return;
    feedbackBusy.current = true;
    setFeedbackLoading(true); setFeedbackError("");
    const start = reset ? 0 : feedbackOffset.current;
    try {
      const { data, error } = await createClient().from("feedback_messages").select("id,email,message,status,created_at").order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + 49);
      if (error) throw error;
      if (!feedbackAlive.current) return;
      const items: Feedback[] = (data ?? []).map((item) => ({ id: item.id, name: item.email, email: item.email, message: item.message, status: item.status, date: new Date(item.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) }));
      setWorkspace((current) => ({ ...current, feedback: reset ? items : [...current.feedback, ...items.filter((item) => !current.feedback.some((existing) => existing.id === item.id))] }));
      feedbackOffset.current = start + items.length; setFeedbackHasMore(items.length === 50);
    } catch { if (feedbackAlive.current) setFeedbackError("Could not load feedback. Check your admin access and try again."); }
    finally { feedbackBusy.current = false; if (feedbackAlive.current) setFeedbackLoading(false); }
  }, []);
  const loadMoreFeedback = useCallback(async () => { if (feedbackHasMore && !feedbackBusy.current) await loadFeedback(false); }, [feedbackHasMore, loadFeedback]);
  useEffect(() => {
    feedbackAlive.current = true;
    void loadFeedback(true);
    return () => { feedbackAlive.current = false; };
  }, [loadFeedback]);
  const [notice, notify] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Context.Provider
      value={{
        ...workspace,
        preferences: catalog.all,
        databaseStatus,
        feedbackLoading, feedbackHasMore, feedbackError, loadMoreFeedback,
        notice,
        error,
        busy,
        notify,
        async saveCommunity(community) {
          setError(""); setBusy(true);
          try {
            const client = createClient();
            const exists = workspace.communities.some((item) => item.id === community.id);
            const fields = { name: community.name, area: community.area, state: community.state ?? "Lagos", latitude: community.latitude, longitude: community.longitude };
            const query = exists ? client.from("community_catalog").update(fields).eq("id", community.id) : client.from("community_catalog").insert({ id: community.id, ...fields, source: "Manually added" });
            const { data, error } = await query.select("id").maybeSingle();
            if (error || !data) throw error ?? new Error("Not authorized");
            const saved: Community = { ...community, source: community.source || "Manually added", updated: "needs review" };
            setWorkspace((state) => ({ ...state, communities: exists ? state.communities.map((item) => item.id === community.id ? saved : item) : [...state.communities, saved] }));
            notify("Community saved."); return true;
          } catch { setError("Could not save community."); return false; }
          finally { setBusy(false); }
        },
        async saveScoresPreview(community) {
          const previous = scoreSaveQueue.current.get(community.id) ?? Promise.resolve(true);
          const save = previous.then(async () => {
            try {
              const scores = Object.fromEntries(Object.entries(community.scores).filter(([, value]) => value != null));
              const { error } = await createClient().from("community_assessments").upsert({ community_id: community.id, scores, source: community.source, updated_at: new Date().toISOString() }, { onConflict: "community_id" });
              if (error) throw error;
              let publishedScores = community.publishedScores;
              if (community.published) {
                const result = await createClient().rpc("set_community_publication", { target: community.id, make_public: true });
                if (result.error) throw result.error;
                const { data } = await createClient().from("community_map_scores").select("scores").eq("community_id", community.id).maybeSingle();
                publishedScores = data?.scores ?? {};
              }
              setWorkspace((state) => ({ ...state, communities: state.communities.map((item) => item.id === community.id ? { ...community, publishedScores, published: item.published, status: item.status } : item), publishedCommunities: state.publishedCommunities.map((item) => item.id === community.id ? { ...item, scores: publishedScores ?? {} } : item) }));
              setError(""); return true;
            } catch { setError("Could not save scores. Check your connection and admin access."); return false; }
          });
          scoreSaveQueue.current.set(community.id, save);
          return save;
        },
        async savePreference(preference) {
          setError("");
          if (catalog.status !== "ready") { setError("Preferences are unavailable. Check your connection and refresh."); notify("Could not save preference."); return false; }
          setBusy(true);
          try {
            const client = createClient();
            const exists = catalog.all.some((item) => item.id === preference.id);
            const query = exists
              ? client.from("preference_catalog").update({ label: preference.label, category: preference.category, enabled: preference.enabled }).eq("id", preference.id)
              : client.from("preference_catalog").insert({ ...preference, sort_order: catalog.all.length });
            const { data, error } = await query.select("id").maybeSingle();
            if (error || !data) throw error ?? new Error("Not authorized.");
            const refreshed = await catalog.refresh();
            notify(refreshed ? "Preference saved." : "Preference saved. Refresh to see the update.");
            return true;
          } catch { setError("Could not save preference. Check your admin access or preference name."); notify("Could not save preference."); return false; }
          finally { setBusy(false); }
        },
        async publishCommunity(id) {
          const community = workspace.communities.find((item) => item.id === id);
          if (!community) return false;
          try {
            const pending = scoreSaveQueue.current.get(id); if (pending && !(await pending)) return false;
            const { data: assessment, error: assessmentError } = await createClient().from("community_assessments").select("scores,source").eq("community_id", id).maybeSingle();
            if (assessmentError) throw assessmentError;
            if (assessment && Object.values(assessment.scores).some((value) => value != null) && !assessment.source.trim()) { notify("Add a source before publishing scores."); return false; }
            const { error } = await createClient().rpc("set_community_publication", { target: id, make_public: true });
            if (error) throw error;
            const { data: published } = await createClient().from("community_map_scores").select("scores").eq("community_id", id).maybeSingle();
            const snapshot: Community = { ...community, source: assessment?.source ?? community.source, scores: published?.scores ?? assessment?.scores ?? {}, publishedScores: published?.scores ?? assessment?.scores ?? {}, status: "published", published: true };
            setWorkspace((state) => ({ ...state, communities: state.communities.map((item) => item.id === id ? { ...item, scores: assessment?.scores ?? item.scores, source: assessment?.source ?? item.source, status: "published", published: true, publishedScores: snapshot.publishedScores } : item), publishedCommunities: [...state.publishedCommunities.filter((item) => item.id !== id), snapshot] }));
            notify("Community published."); return true;
          } catch { notify("Could not publish community."); return false; }
        },
        async unpublishCommunity(id) {
          try {
            const { error } = await createClient().rpc("set_community_publication", { target: id, make_public: false });
            if (error) throw error;
            setWorkspace((state) => ({ ...state, communities: state.communities.map((item) => item.id === id ? { ...item, status: "draft", published: false } : item), publishedCommunities: state.publishedCommunities.filter((item) => item.id !== id) }));
            notify("Community unpublished."); return true;
          } catch { notify("Could not unpublish community."); return false; }
        },
        deleteCommunity() {
          setError("Deleting database records is not available yet.");
          return Promise.resolve(false);
        },
        async setFeedbackStatus(id, status) {
          setError("");
          try {
            const { data, error } = await createClient().from("feedback_messages").update({ status }).eq("id", id).select("id").maybeSingle();
            if (error || !data) throw error ?? new Error("Feedback unavailable.");
            setWorkspace((state) => ({ ...state, feedback: state.feedback.map((item) => item.id === id ? { ...item, status } : item) }));
            notify("Feedback updated.");
            return true;
          } catch { setError("Could not update feedback."); notify("Could not update feedback."); return false; }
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
