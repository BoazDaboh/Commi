"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export default function IncrementalList<T>({ items, children, pageSize = 30 }: { items: T[]; children: (visible: T[]) => ReactNode; pageSize?: number }) {
  const [count, setCount] = useState(pageSize);
  const [loading, setLoading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const remaining = count < items.length;
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !remaining) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !timer) {
        setLoading(true);
        timer = setTimeout(() => { setCount((current) => current + pageSize); setLoading(false); timer = undefined; }, 300);
      } else if (!entry.isIntersecting && timer) { clearTimeout(timer); timer = undefined; setLoading(false); }
    }, { rootMargin: "80px" });
    observer.observe(node);
    return () => { observer.disconnect(); if (timer) clearTimeout(timer); };
  }, [remaining, count, pageSize]);
  return <>{children(items.slice(0, count))}{remaining && <div ref={sentinel} style={{ textAlign: "center", padding: "12px", fontSize: "12px", color: "#707368" }}><button type="button" onClick={() => setCount((current) => current + pageSize)} style={{ border: 0, background: "transparent", color: "inherit", cursor: "pointer" }}>{loading ? "Loading…" : "Load more"}</button></div>}</>;
}
