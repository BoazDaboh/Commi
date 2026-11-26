export type CommunityRow = { id: number; name: string; area: string; latitude: number; longitude: number; source: string; review_status: string };

// Maps and aggregate scores require every community; requests are bounded even
// though list components render those results incrementally.
export async function fetchCommunities(signal: AbortSignal): Promise<CommunityRow[]> {
  const rows: CommunityRow[] = [];
  const seen = new Set<number>();
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    const response = await fetch(`http://127.0.0.1:8080/communities?limit=${pageSize}&offset=${offset}`, { signal });
    if (!response.ok) throw new Error("API unavailable");
    const page: unknown = await response.json();
    if (!Array.isArray(page)) throw new Error("Invalid response");
    const fresh = (page as CommunityRow[]).filter((row) => !seen.has(row.id));
    for (const row of fresh) seen.add(row.id);
    rows.push(...fresh);
    if (page.length < pageSize || fresh.length === 0) return rows;
  }
}
