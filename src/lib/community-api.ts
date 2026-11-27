import { createClient } from "@/lib/supabase/client";
import type { Community } from "@/lib/admin";

type Row = { id: string; name: string; area: string; state: string; latitude: number; longitude: number; source: string; review_status: string; published: boolean };
type Assessment = { community_id: string; scores: Record<string, number | null>; source: string; updated_at: string };
type MapScores = { community_id: string; scores: Record<string, number> };
type Provenance = { community_id: string; provisional: boolean };
type Alias = { community_id: string; alias: string };

export async function fetchCommunities(signal: AbortSignal, admin = false, state?: string): Promise<Community[]> {
  const client = createClient();
  async function allPages<T>(table: string, columns: string, order: string): Promise<T[]> {
    const size = 500;
    const read = async (offset: number) => {
      let query = client.from(table).select(columns).order(order).range(offset, offset + size - 1);
      if (state && table === "community_catalog") query = query.eq("state", state);
      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as T[];
    };
    const first = await read(0);
    const rows = [...first];
    if (first.length < size) return rows;
    for (let offset = size; ; offset += size * 4) {
      const pages = await Promise.all([read(offset), read(offset + size), read(offset + size * 2), read(offset + size * 3)]);
      for (const page of pages) { rows.push(...page); if (page.length < size) return rows; }
    }
  }
  async function allAliases(): Promise<Alias[]> {
    const rows: Alias[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client.rpc("community_name_aliases", { p_state: state ?? null }).range(offset, offset + 499).abortSignal(signal);
      if (error) throw error;
      rows.push(...(data ?? []));
      if ((data ?? []).length < 500) return rows;
    }
  }
  const [rows, mapScores, provenance, assessments, aliases] = await Promise.all([
    allPages<Row>("community_catalog", "id,name,area,state,latitude,longitude,source,review_status,published", "id"),
    allPages<MapScores>("community_map_scores", "community_id,scores", "community_id"),
    allPages<Provenance>("community_score_provenance", "community_id,provisional", "community_id"),
    admin ? allPages<Assessment>("community_assessments", "community_id,scores,source,updated_at", "community_id") : Promise.resolve([]),
    allAliases().catch(() => []),
  ]);
  const visibleScores = new Map(mapScores.map((row) => [row.community_id, row.scores]));
  const drafts = new Map(assessments.map((row) => [row.community_id, row]));
  const provisional = new Set(provenance.filter((row) => row.provisional).map((row) => row.community_id));
  const aliasesByCommunity = new Map<string, string[]>();
  for (const alias of aliases) aliasesByCommunity.set(alias.community_id, [...(aliasesByCommunity.get(alias.community_id) ?? []), alias.alias]);
  return rows.map((row) => {
    const draft = drafts.get(row.id);
    return { id: row.id, name: row.name, aliases: aliasesByCommunity.get(row.id) ?? [], nameProvisional: row.review_status === "provisional", area: row.area, state: row.state, latitude: row.latitude, longitude: row.longitude, source: draft?.source ?? row.source, updated: draft?.updated_at ?? row.review_status.replaceAll("_", " "), status: row.published ? "published" : "draft", scores: admin ? (draft?.scores ?? visibleScores.get(row.id) ?? {}) : (visibleScores.get(row.id) ?? {}), publishedScores: visibleScores.get(row.id) ?? {}, provisional: provisional.has(row.id), dataKind: "research", published: row.published };
  });
}
