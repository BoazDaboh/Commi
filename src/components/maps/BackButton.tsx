"use client";

import { useRouter } from "next/navigation";
import styles from "./BackButton.module.css";

export default function BackButton({ fallback = "/" }: { fallback?: string }) {
  const router = useRouter();
  return <button type="button" className={styles.back} onClick={() => { if (window.history.length > 1) router.back(); else router.push(fallback); }}><span aria-hidden="true">←</span> Back</button>;
}
