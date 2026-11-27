export type Bookmark = { key: string; id: string; name: string; area: string; state?: string; preferences: string[] };
const bookmarkKey = "commi:community-bookmarks:lagos:v1";
const bookmarkEvent = "commi-community-bookmarks";
export function readBookmarks() { try { return localStorage.getItem(bookmarkKey) ?? "[]"; } catch { return "[]"; } }
export function subscribeBookmarks(callback: () => void) {
  const changed = (event: StorageEvent) => { if (event.key === bookmarkKey) callback(); };
  window.addEventListener("storage", changed); window.addEventListener(bookmarkEvent, callback);
  return () => { window.removeEventListener("storage", changed); window.removeEventListener(bookmarkEvent, callback); };
}
export function parseBookmarks(raw: string): Bookmark[] {
  try { const value = JSON.parse(raw); return Array.isArray(value) ? value.filter((item) => item && typeof item.key === "string" && typeof item.id === "string" && typeof item.name === "string" && typeof item.area === "string" && Array.isArray(item.preferences) && item.preferences.every((id: unknown) => typeof id === "string")) : []; } catch { return []; }
}
export function bookmarkId(id: string, selected: string[]) { return JSON.stringify([id, [...selected].sort()]); }
export function saveBookmarks(items: Bookmark[]) { try { localStorage.setItem(bookmarkKey, JSON.stringify(items)); window.dispatchEvent(new Event(bookmarkEvent)); return true; } catch { return false; } }
