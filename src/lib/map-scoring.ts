import type { Community } from "./admin";

export function preferenceAggregate(community: Community, selected: string[]) {
  const values = selected.flatMap((id) => {
    const value = community.scores[id];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? [value] : [];
  });
  return { score: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null, count: values.length, total: selected.length };
}
export function lgaAggregate(communities: Community[], selected: string[]) {
  const scores = communities.map((community) => preferenceAggregate(community, selected).score).filter((score): score is number => score !== null);
  return { score: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null, count: scores.length, total: communities.length };
}
export function scoreColor(score: number | null) {
  if (score === null) return "#7b807b";
  if (score < 25) return "#ffc19d";
  if (score < 50) return "#fa9569";
  if (score < 75) return "#e66a3c";
  return "#c53917";
}

export function scoreLabel(score: number | null | undefined) {
  if (score == null || !Number.isFinite(score)) return "Unknown";
  return ["Very poor", "Poor", "Fair", "Good", "Excellent"][Math.max(0, Math.min(4, Math.round(score / 25)))];
}
