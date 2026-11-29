let started = false;

export function warmBasemap() {
  if (started || typeof window === "undefined") return;
  started = true;
  void Promise.allSettled([
    fetch("/maps/commi-style.json").then((response) => response.ok ? response.arrayBuffer() : undefined),
    fetch("https://tiles.openfreemap.org/backup_planet", { credentials: "omit" }).then((response) => response.ok ? response.arrayBuffer() : undefined),
  ]);
}
