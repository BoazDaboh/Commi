"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import ClientAccount from "@/components/ClientAccount";
import styles from "@/app/map/[location]/map.module.css";

export default function ClientNav({ onCompare, onPreferences }: { onCompare?: () => void; onPreferences?: () => void }) {
  const menuRef = useRef<HTMLDialogElement>(null);
  const menuId = useId();
  function run(action: () => void) { menuRef.current?.close(); action(); }
  return <>
    <button type="button" className={styles.clientMenuButton} aria-label="Open menu" aria-haspopup="dialog" aria-controls={menuId} onClick={() => menuRef.current?.showModal()}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></svg></button>
    <dialog id={menuId} ref={menuRef} className={styles.clientMenuPanel} aria-labelledby={`${menuId}-title`} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.clientMenuHeading}><span id={`${menuId}-title`} className={styles.clientMenuBrand}>commi<span>.</span></span><button type="button" className={styles.clientMenuClose} aria-label="Close menu" onClick={() => menuRef.current?.close()}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      <ClientAccount position="top" />
      <nav aria-label="Main navigation">
        <Link href="/" onClick={() => menuRef.current?.close()}>Home <span>↗</span></Link>
        <Link href="/map/lagos" onClick={() => menuRef.current?.close()}>Explore map <span>↗</span></Link>
        <Link href="/bookmarks" onClick={() => menuRef.current?.close()}>Saved places <span>↗</span></Link>
        {onCompare ? <button type="button" onClick={() => run(onCompare)}>Compare communities <span>↗</span></button> : <Link href="/map/lagos?section=compare" onClick={() => menuRef.current?.close()}>Compare communities <span>↗</span></Link>}
        {onPreferences ? <button type="button" onClick={() => run(onPreferences)}>Preferences <span>↗</span></button> : <Link href="/map/lagos?preferences=1" onClick={() => menuRef.current?.close()}>Preferences <span>↗</span></Link>}
        <Link href="/#feedback" onClick={() => menuRef.current?.close()}>Feedback <span>↗</span></Link>
        <hr className={styles.clientMenuDivider} />
        <Link className={styles.clientMenuResearch} href="/commi-research" onClick={() => menuRef.current?.close()}>Add to research <span>↗</span></Link>
        <Link className={styles.clientMenuResearch} href="/commi-research/reviews" onClick={() => menuRef.current?.close()}>Rate other research <span>↗</span></Link>
        <a href="https://buymeamalt.com/@boaz_" target="_blank" rel="noopener noreferrer">Buy me a malt <span>↗</span></a>
      </nav>
      <div className={styles.clientMenuBottom}><ClientAccount position="bottom" /><div className={styles.clientMenuFooter}><span>Built by Boaz</span><a href="https://github.com/BoazDaboh/Commi" target="_blank" rel="noopener noreferrer">GitHub ↗</a></div></div>
    </dialog>
  </>;
}
