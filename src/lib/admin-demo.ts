import { preferences as mapPreferences } from "@/lib/preferences";
import type { AdminWorkspace, Community } from "./admin";

const samples = [
  {
    id: "ikeja-gra",
    name: "Ikeja GRA",
    area: "Ikeja",
    latitude: 6.585,
    longitude: 3.354,
    scores: { power: 82, flood: 76, roads: 90, drainage: 70 },
    published: true,
  },
  {
    id: "yaba",
    name: "Yaba",
    area: "Lagos Mainland",
    latitude: 6.515,
    longitude: 3.376,
    scores: { power: 74, flood: 60, roads: 78, drainage: 65 },
    published: true,
  },
  {
    id: "surulere",
    name: "Surulere",
    area: "Surulere",
    latitude: 6.501,
    longitude: 3.35,
    scores: { power: 65, roads: 72, drainage: 55 },
    published: false,
  },
  {
    id: "lekki-phase-1",
    name: "Lekki Phase I",
    area: "Eti-Osa",
    latitude: 6.447,
    longitude: 3.47,
    scores: { power: 88, flood: 45, roads: 84, drainage: 50 },
    published: true,
  },
  {
    id: "ikorodu",
    name: "Ikorodu",
    area: "Ikorodu",
    latitude: 6.619,
    longitude: 3.508,
    scores: { power: 55, flood: 70 },
    published: false,
  },
  {
    id: "ajah",
    name: "Ajah",
    area: "Eti-Osa",
    latitude: 6.47,
    longitude: 3.566,
    scores: { roads: 62 },
    published: false,
  },
];
const communities: Community[] = samples.map((sample) => ({
  ...sample,
  scores: { ...sample.scores } as Record<string, number>,
  status: sample.published ? "published" : "draft",
  source: "Sample assessment",
  updated: "Sample data",
  dataKind: "demo",
}));
const infrastructure = new Set([
  "power",
  "roads",
  "drainage",
  "internet",
  "water",
  "waste",
  "lighting",
]);
const mobility = new Set([
  "commute",
  "transport",
  "walkability",
  "traffic",
  "parking",
]);

export const demoWorkspace: AdminWorkspace = {
  communities,
  publishedCommunities: communities
    .filter(({ published }) => published)
    .map((community) => ({ ...community, scores: { ...community.scores } })),
  preferences: mapPreferences.map((preference) => ({
    ...preference,
    category: infrastructure.has(preference.id)
      ? "Infrastructure"
      : mobility.has(preference.id)
        ? "Mobility"
        : "Environment & amenities",
    enabled: true,
  })),
  feedback: [
    {
      id: "sample-1",
      name: "Ada O.",
      email: "ada@example.com",
      message:
        "I'd like to compare neighbourhoods for power supply and commute time.",
      date: "Sample",
      status: "new",
    },
    {
      id: "sample-2",
      name: "Tunde A.",
      email: "tunde@example.com",
      message: "Please include street lighting in the preferences.",
      date: "Sample",
      status: "new",
    },
  ],
};
