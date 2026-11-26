const prefix = "commi:login-attempts:";
export const attemptLimit = 5;
export const lockDuration = 15 * 60 * 1000;
type Attempts = { count: number; lockedUntil: number };

function key(email: string) { return prefix + email.trim().toLowerCase(); }
export function readAttempts(email: string): Attempts {
  if (!email.trim()) return { count: 0, lockedUntil: 0 };
  try {
    const record = JSON.parse(localStorage.getItem(key(email)) ?? "null");
    if (!record || typeof record.count !== "number" || typeof record.lockedUntil !== "number") return { count: 0, lockedUntil: 0 };
    if (record.lockedUntil && record.lockedUntil <= Date.now()) { localStorage.removeItem(key(email)); return { count: 0, lockedUntil: 0 }; }
    return { count: Math.max(0, Math.min(attemptLimit, record.count)), lockedUntil: record.lockedUntil };
  } catch { return { count: 0, lockedUntil: 0 }; }
}
export function recordFailure(email: string, fallbackCount = 0): Attempts {
  const previous = readAttempts(email);
  const count = Math.min(Math.max(previous.count, fallbackCount) + 1, attemptLimit);
  const next = { count, lockedUntil: count >= attemptLimit ? Date.now() + lockDuration : 0 };
  try { localStorage.setItem(key(email), JSON.stringify(next)); } catch { /* In-memory state remains active for this page. */ }
  return next;
}
export function clearAttempts(email: string) { try { localStorage.removeItem(key(email)); } catch { /* Storage unavailable. */ } }
