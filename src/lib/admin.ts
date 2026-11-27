export type AdminSection =
  "overview" | "communities" | "preferences" | "map-data" | "research" | "feedback";
export type Community = {
  id: string;
  name: string;
  aliases?: string[];
  nameProvisional?: boolean;
  area: string;
  state?: string;
  latitude: number;
  longitude: number;
  status: "draft" | "published";
  scores: Record<string, number | null>;
  publishedScores?: Record<string, number | null>;
  provisional?: boolean;
  source: string;
  updated: string;
  dataKind: "demo" | "research";
  published: boolean;
};
export type Preference = {
  id: string;
  label: string;
  category: string;
  enabled: boolean;
};
export type Feedback = {
  id: string;
  name: string;
  email: string;
  message: string;
  date: string;
  status: "new" | "reviewed" | "resolved";
};
export type AdminWorkspace = {
  communities: Community[];
  publishedCommunities: Community[];
  preferences: Preference[];
  feedback: Feedback[];
};
export const adminNavigation: {
  id: AdminSection;
  label: string;
  href: string;
}[] = [
  { id: "overview", label: "Overview", href: "/admin" },
  { id: "communities", label: "Communities", href: "/admin/communities" },
  { id: "preferences", label: "Preferences", href: "/admin/preferences" },
  { id: "map-data", label: "Map data", href: "/admin/map-data" },
  { id: "research", label: "Rate research", href: "/admin/research" },
  { id: "feedback", label: "Feedback", href: "/admin/feedback" },
];
export function completeness(community: Community, preferences: Preference[]) {
  const enabled = preferences.filter(({ enabled }) => enabled);
  return enabled.length
    ? Math.round(
        (100 *
          enabled.filter(({ id }) => community.scores[id] != null).length) /
          enabled.length,
      )
    : 0;
}
export function matchScore(community: Community, selected: string[]) {
  if (!selected.length || selected.some((id) => community.scores[id] == null))
    return null;
  return Math.round(
    selected.reduce((total, id) => total + (community.scores[id] ?? 0), 0) /
      selected.length,
  );
}
