"use client";

import { useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import styles from "@/app/commi-research/contribute.module.css";

export default function ResearchEditorPanel({ title, panelRef, onClose, children }: { title: string; panelRef: RefObject<HTMLElement | null>; onClose: () => void; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const gesture = useRef<{ pointer: number; start: number; height: number; min: number; max: number; distance: number } | null>(null);
  const skipClick = useRef(false);
  function start(event: PointerEvent<HTMLButtonElement>) {
    const panel = panelRef.current;
    if (!panel || (event.pointerType === "mouse" && event.button !== 0)) return;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const min = viewportHeight * 0.2;
    const max = Math.max(panel.clientHeight, viewportHeight * (window.matchMedia("(max-width: 700px)").matches ? 0.8 : 0.82));
    gesture.current = { pointer: event.pointerId, start: event.clientY, height: panel.clientHeight, min, max, distance: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    panel.style.setProperty("transition", "none");
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const panel = panelRef.current;
    if (!panel || !gesture.current || gesture.current.pointer !== event.pointerId) return;
    const distance = event.clientY - gesture.current.start;
    gesture.current.distance = distance;
    const height = Math.max(gesture.current.min, Math.min(gesture.current.max, gesture.current.height - distance));
    panel.style.setProperty("height", `${height}px`);
  }
  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    if (!gesture.current || gesture.current.pointer !== event.pointerId) return;
    const distance = gesture.current.distance;
    gesture.current = null;
    skipClick.current = !cancelled && Math.abs(distance) > 10;
    if (skipClick.current) window.setTimeout(() => { skipClick.current = false; }, 350);
    if (!cancelled && distance > 30) setCollapsed(true);
    else if (!cancelled && distance < -30) setCollapsed(false);
    const panel = panelRef.current;
    if (panel) {
      panel.style.removeProperty("transition");
      requestAnimationFrame(() => panel.style.removeProperty("height"));
    }
  }
  return <section ref={panelRef} tabIndex={-1} className={`${styles.editorSection}${collapsed ? ` ${styles.editorCollapsed}` : ""}`} aria-label={title}>
    <header className={styles.editorPanelHeader}>
      <button type="button" className={styles.editorPanelHandle} aria-expanded={!collapsed} aria-label={collapsed ? "Expand rating editor" : "Minimize rating editor"} onClick={() => { if (skipClick.current) { skipClick.current = false; return; } setCollapsed((value) => !value); }} onPointerDown={start} onPointerMove={move} onPointerUp={(event) => finish(event)} onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}>
        <span className={styles.editorPanelNotch} aria-hidden="true" />{collapsed && <span>{title}</span>}
      </button>
      <button type="button" className={styles.researchEditorClose} aria-label="Close rating editor" onClick={onClose}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
    </header>
    <div className={styles.editorPanelBody}>{children}</div>
  </section>;
}
