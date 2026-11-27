import { preferences as mapPreferences } from "@/lib/preferences";
import { categoryForPreference } from "@/lib/preference-categories";
import type { AdminWorkspace } from "./admin";

export const demoWorkspace: AdminWorkspace = {
  communities: [],
  publishedCommunities: [],
  preferences: mapPreferences.map((preference) => ({
    ...preference,
    category: categoryForPreference(preference.id),
    enabled: true,
  })),
  feedback: [],
};
