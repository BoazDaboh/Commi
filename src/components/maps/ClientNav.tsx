"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import ClientAccount from "@/components/ClientAccount";
import styles from "@/app/map/[location]/map.module.css";

const icons: Record<string, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10H3z" /><path d="M9 20v-7h6v7" /></>,
  map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15m6-12v15" /></>,
  saved: <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" />,
  compare: <><path d="M4 7h13m-4-4 4 4-4 4M20 17H7m4-4-4 4 4 4" /></>,
  preferences: <><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="2.5" fill="white" /><circle cx="16" cy="17" r="2.5" fill="white" /></>,
  feedback: <><path d="M4 5h16v12H8l-4 3z" /><path d="M8 9h8M8 13h5" /></>,
  research: <><path d="M5 3h14v18H5zM8 8h8M8 12h5" /><path d="M16 15v5m-2.5-2.5h5" /></>,
  rate: <><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" /></>,
  support: <><path d="M5 8h13l-1 12H6zM18 10h2a2 2 0 0 1 0 4h-2M8 4v2m4-2v2m4-2v2" /></>,
};
function NavLabel({ icon, children }: { icon: keyof typeof icons; children: ReactNode }) {
  return <span className={styles.clientMenuLabel}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[icon]}</svg>{children}</span>;
}

export default function ClientNav({ onCompare, onPreferences }: { onCompare?: () => void; onPreferences?: () => void }) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLDialogElement>(null);
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const panel = menuRef.current;
    const viewport = window.visualViewport;
    if (!panel || !viewport) return;
    const update = () => {
      panel.style.setProperty("--menu-viewport-height", `${viewport.height}px`);
      panel.style.setProperty("--menu-viewport-top", `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      panel.style.removeProperty("--menu-viewport-height");
      panel.style.removeProperty("--menu-viewport-top");
    };
  }, [menuOpen]);
  function run(action: () => void) { menuRef.current?.close(); action(); }
  return <>
    <button type="button" className={styles.clientMenuButton} aria-label="Open menu" aria-haspopup="dialog" aria-controls={menuId} onClick={() => { menuRef.current?.showModal(); setMenuOpen(true); }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></svg></button>
    <dialog id={menuId} ref={menuRef} className={styles.clientMenuPanel} aria-labelledby={`${menuId}-title`} autoFocus onClose={() => setMenuOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.clientMenuHeading}><span id={`${menuId}-title`} className={styles.clientMenuBrand}>commi<span>.</span></span><button type="button" className={styles.clientMenuClose} aria-label="Close menu" onClick={() => menuRef.current?.close()}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      <div className={styles.clientMenuBody}>
      <ClientAccount position="top" />
      <nav aria-label="Main navigation">
        <Link href="/" aria-current={pathname === "/" ? "page" : undefined} onClick={(event) => { menuRef.current?.close(); if (pathname === "/") { event.preventDefault(); window.history.replaceState(window.history.state, "", "/"); window.scrollTo({ top: 0, behavior: "instant" }); } }}><NavLabel icon="home">Home</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <Link href="/map/lagos" aria-current={pathname.startsWith("/map/") ? "page" : undefined} onClick={() => menuRef.current?.close()}><NavLabel icon="map">Explore map</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <Link href="/bookmarks" aria-current={pathname === "/bookmarks" ? "page" : undefined} onClick={() => menuRef.current?.close()}><NavLabel icon="saved">Saved places</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        {onCompare ? <button type="button" onClick={() => run(onCompare)}><NavLabel icon="compare">Compare communities</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></button> : <Link href="/map/lagos?section=compare" onClick={() => menuRef.current?.close()}><NavLabel icon="compare">Compare communities</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>}
        {onPreferences ? <button type="button" onClick={() => run(onPreferences)}><NavLabel icon="preferences">Preferences</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></button> : <Link href="/map/lagos?preferences=1" onClick={() => menuRef.current?.close()}><NavLabel icon="preferences">Preferences</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>}
        <hr className={styles.clientMenuDivider} />
        <Link className={styles.clientMenuResearch} href="/commi-research" aria-current={pathname === "/commi-research" ? "page" : undefined} onClick={() => menuRef.current?.close()}><NavLabel icon="research">Contribute data</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <Link className={styles.clientMenuResearch} href="/commi-research/submissions" aria-current={pathname === "/commi-research/submissions" ? "page" : undefined} onClick={() => menuRef.current?.close()}><NavLabel icon="rate">My research</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <Link className={styles.clientMenuResearch} href="/commi-research/reviews" aria-current={pathname === "/commi-research/reviews" ? "page" : undefined} onClick={() => menuRef.current?.close()}><NavLabel icon="rate">Review research</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <Link href="/#feedback" onClick={() => menuRef.current?.close()}><NavLabel icon="feedback">Feedback</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></Link>
        <a href="https://buymeamalt.com/@boaz_" target="_blank" rel="noopener noreferrer"><NavLabel icon="support">Buy me a coffee</NavLabel><span aria-hidden="true"><ArrowUpRight /></span></a>
      </nav>
      </div>
      <div className={styles.clientMenuBottom}><ClientAccount position="bottom" /><div className={styles.clientMenuFooter}><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/data-sources">Data sources <ArrowUpRight /></Link><a href="https://github.com/BoazDaboh/Commi" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight /></a></div></div>
    </dialog>
  </>;
}
