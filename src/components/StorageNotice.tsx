"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import styles from "./StorageNotice.module.css";

const key = "commi:storage-notice:v1";
const eventName = "commi-storage-notice-changed";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(eventName, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(eventName, callback); };
}
function isVisible() {
  try { return localStorage.getItem(key) !== "dismissed"; } catch { return true; }
}

export default function StorageNotice() {
  const visible = useSyncExternalStore(subscribe, isVisible, () => false);
  const [dismissed, setDismissed] = useState(false);
  if (!visible || dismissed) return null;
  function dismiss() {
    try { localStorage.setItem(key, "dismissed"); window.dispatchEvent(new Event(eventName)); } catch { /* Dismiss for this visit if storage is unavailable. */ }
    setDismissed(true);
  }
  return <aside className={styles.notice} aria-label="Cookies and browser storage">
    <p>Commi uses cookies for sign-in and browser storage to remember your choices. <Link href="/privacy">Privacy policy</Link></p>
    <button type="button" onClick={dismiss}>Got it</button>
  </aside>;
}
