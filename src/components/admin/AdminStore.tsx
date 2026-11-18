"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type {
  AdminWorkspace,
  Community,
  Feedback,
  Preference,
} from "@/lib/admin";

type AdminStore = AdminWorkspace & {
  saveCommunity: (community: Community) => Promise<boolean>;
  savePreference: (preference: Preference) => Promise<boolean>;
  publishCommunity: (id: string) => Promise<boolean>;
  unpublishCommunity: (id: string) => Promise<boolean>;
  deleteCommunity: (id: string) => Promise<boolean>;
  setFeedbackStatus: (
    id: string,
    status: Feedback["status"],
  ) => Promise<boolean>;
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
  const [workspace, setWorkspace] = useState(initial);
  const [notice, notify] = useState("");
  function complete(message: string) {
    notify(message + " Preview only.");
    return Promise.resolve(true);
  }
  return (
    <Context.Provider
      value={{
        ...workspace,
        notice,
        error: "",
        busy: false,
        notify,
        saveCommunity(community) {
          setWorkspace((state) => {
            const draft: Community = {
              ...community,
              status: "draft",
              updated: "Just now",
              dataKind: "demo",
              published: state.publishedCommunities.some(
                ({ id }) => id === community.id,
              ),
            };
            return {
              ...state,
              communities: state.communities.some(
                ({ id }) => id === community.id,
              )
                ? state.communities.map((item) =>
                    item.id === community.id ? draft : item,
                  )
                : [...state.communities, draft],
            };
          });
          return complete("Draft saved.");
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
        deleteCommunity(id) {
          setWorkspace((state) => ({
            ...state,
            communities: state.communities.filter((item) => item.id !== id),
            publishedCommunities: state.publishedCommunities.filter(
              (item) => item.id !== id,
            ),
          }));
          return complete("Community removed.");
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
