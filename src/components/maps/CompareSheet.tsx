"use client";

import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import styles from "@/app/map/[location]/map.module.css";
import useSheetDrag from "./useSheetDrag";

export default function CompareSheet({ open, onOpenChange, children }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const gesture = useRef<{ pointer: number; start: number; distance: number } | null>(null);
  const skipClick = useRef(false);
  const handleDrag = useSheetDrag(dialog, () => dialog.current?.close());
  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) node.showModal();
    else if (!open && node?.open) node.close();
  }, [open]);
  function start(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    gesture.current = { pointer: event.pointerId, start: event.clientY, distance: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!gesture.current || gesture.current.pointer !== event.pointerId) return;
    gesture.current.distance = event.clientY - gesture.current.start;
    event.currentTarget.style.setProperty("transform", `translate(-50%, ${Math.max(-35, Math.min(0, gesture.current.distance))}px)`);
  }
  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    if (!gesture.current || gesture.current.pointer !== event.pointerId) return;
    const distance = gesture.current.distance;
    gesture.current = null;
    event.currentTarget.style.removeProperty("transform");
    skipClick.current = !cancelled && Math.abs(distance) > 10;
    if (skipClick.current) window.setTimeout(() => { skipClick.current = false; }, 350);
    if (!cancelled && distance < -30) onOpenChange(true);
  }
  return <>
    <button type="button" className={styles.compareLauncher} aria-haspopup="dialog" aria-expanded={open} aria-label="Open community comparison" onClick={() => { if (skipClick.current) { skipClick.current = false; return; } onOpenChange(true); }} onPointerDown={start} onPointerMove={move} onPointerUp={(event) => finish(event)} onPointerCancel={(event) => finish(event, true)}>
      <span className={styles.compareLauncherHandle} aria-hidden="true" /><span>Compare communities</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
    </button>
    <dialog ref={dialog} className={styles.compareSheet} aria-labelledby={titleId} autoFocus onClose={() => onOpenChange(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.compareSheetContent}>
        <span className={styles.compareSheetHandle} aria-hidden="true" {...handleDrag} />
        <header className={styles.compareSheetHeader}><h2 id={titleId}>Compare communities</h2><button type="button" aria-label="Close comparison" onClick={() => dialog.current?.close()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></header>
        <div className={styles.compareSheetBody}>{children}</div>
      </div>
    </dialog>
  </>;
}
