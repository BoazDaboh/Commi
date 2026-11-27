"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNavigation, type AdminWorkspace } from "@/lib/admin";
import { AdminProvider, useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import styles from "./admin.module.css";
import AccountMenuButton from "@/components/AccountMenuButton";

function Workspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [history, setHistory] = useState({ back: false, forward: false });
  useEffect(() => {
    const nav = (window as Window & { navigation?: EventTarget & { canGoBack: boolean; canGoForward: boolean } }).navigation;
    let frame = 0;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setHistory({ back: nav?.canGoBack ?? window.history.length > 1, forward: nav?.canGoForward ?? false })); };
    update(); nav?.addEventListener("currententrychange", update); window.addEventListener("popstate", update);
    return () => { cancelAnimationFrame(frame); nav?.removeEventListener("currententrychange", update); window.removeEventListener("popstate", update); };
  }, []);
  const { feedback, notice, notify, error } = useAdmin();
  const active = adminNavigation.find(({ href }) => href === pathname) ?? adminNavigation.find(({ href }) => href !== "/admin" && pathname.startsWith(`${href}/`));
  const communityEditor = /^\/admin\/communities\/[^/]+\/(edit|scores)$/.test(pathname);
  const unread = feedback.filter(({ status }) => status === "new").length;

  return (
    <div className={styles.workspace}>
      <a href="#admin-content" className={styles.skipLink}>
        Skip to content
      </a>
      {mobileOpen && (
        <button
          className={styles.sidebarBackdrop}
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        id="admin-sidebar"
        className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}
        aria-label="Admin navigation"
      >
        <div className={styles.brandRow}>
          <Link
            href="/admin"
            className={styles.brand}
            onClick={() => setMobileOpen(false)}
          >
            commi<span>.</span>
          </Link>
          <span className={styles.adminLabel}>ADMIN</span>
          <button
            className={`${styles.iconButton} ${styles.mobileClose}`}
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <AdminIcon name="close" />
          </button>
        </div>
        <div className={styles.workspaceIdentity}>
          <span className={styles.workspaceMark}>
            <AdminIcon name="layers" size={19} />
          </span>
          <div>
            <strong>Commi workspace</strong>
            <span>Lagos State, Nigeria</span>
          </div>
        </div>
        <div className={styles.navLabel}>WORKSPACE</div>
        <nav>
          {adminNavigation.map(({ id, label, href }) => (
            <Link
              key={id}
              href={href}
              aria-current={pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? "page" : undefined}
              className={`${styles.navItem} ${pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)) ? styles.navActive : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <AdminIcon name={id} />
              <span>{label}</span>
              {id === "feedback" && unread > 0 && (
                <span className={styles.navCount}>{unread}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          <AccountMenuButton className={styles.adminLogout} />
          <Link href="/map/lagos" className={styles.publicLink}>
            <AdminIcon name="external" />
            <span>Open public map</span>
          </Link>
          <div className={styles.workspaceFooter}>
            <span className={styles.avatar}>C</span>
            <div>
              <strong>Commi</strong>
              <span>Dashboard preview</span>
            </div>
          </div>
        </div>
      </aside>
      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>
            <button
              className={`${styles.iconButton} ${styles.menuButton}`}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              aria-controls="admin-sidebar"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <AdminIcon name="menu" />
            </button>
            <nav className={styles.windowHistory} aria-label="Page navigation">
              <button type="button" className={styles.iconButton} aria-label="Go back" title="Back" disabled={!history.back} onClick={() => window.history.back()}><AdminIcon name="arrow" size={17} style={{ transform: "rotate(180deg)" }} /></button>
              <button type="button" className={styles.iconButton} aria-label="Refresh page" title="Refresh" onClick={() => window.location.reload()}><AdminIcon name="refresh" size={17} /></button>
              <button type="button" className={styles.iconButton} aria-label="Go forward" title="Forward" disabled={!history.forward} onClick={() => window.history.forward()}><AdminIcon name="arrow" size={17} /></button>
            </nav>
            <span>Workspace</span>
            <span className={styles.breadcrumbSlash}>/</span>
            {communityEditor ? <><Link href="/admin/communities" className={styles.breadcrumbLink}>Communities</Link><span className={styles.breadcrumbSlash}>/</span><strong>{pathname.endsWith("/scores") ? "Scores" : "Edit"}</strong></> : pathname === "/admin/map-data/lagos" ? <><Link href="/admin/map-data" className={styles.breadcrumbLink}>Map data</Link><span className={styles.breadcrumbSlash}>/</span><strong>Lagos</strong></> : <strong>{active?.label ?? "Admin"}</strong>}
          </div>
        </header>
        <main id="admin-content" className={styles.main}>
          {children}
        </main>
        <footer className={styles.footer}>
          <span>
            commi<span className={styles.accent}>.</span>
          </span>
          <span>Lagos State, Nigeria</span>
        </footer>
      </div>
      <div className={styles.liveRegion} role="status" aria-live="polite">
        {notice}
      </div>
      {notice && (
        <div className={styles.toast}>
          <AdminIcon name={error ? "close" : "check"} />
          <span aria-hidden="true">{notice}</span>
          <button
            className={styles.iconButton}
            aria-label="Dismiss notification"
            onClick={() => notify("")}
          >
            <AdminIcon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminShell({
  children,
  initial,
}: {
  children: ReactNode;
  initial: AdminWorkspace;
}) {
  return (
    <AdminProvider initial={initial}>
      <Workspace>{children}</Workspace>
    </AdminProvider>
  );
}
