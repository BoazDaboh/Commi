export function safeReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\x00-\x1f\x7f]/.test(value)) return "/map/lagos";
  try {
    const url = new URL(value, "https://commi.invalid");
    if (url.origin !== "https://commi.invalid" || url.pathname === "/login") return "/map/lagos";
    return url.pathname + url.search + url.hash;
  } catch { return "/map/lagos"; }
}
