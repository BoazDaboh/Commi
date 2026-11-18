"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNavigation, type AdminWorkspace } from "@/lib/admin";
import { AdminProvider, useAdmin } from "./AdminStore";
import AdminIcon from "./AdminIcon";
import styles from "./admin.module.css";

function Workspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { feedback, notice, notify, error } = useAdmin();
  const active = adminNavigation.find(({ href }) => href === pathname);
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
              aria-current={pathname === href ? "page" : undefined}
              className={`${styles.navItem} ${pathname === href ? styles.navActive : ""}`}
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
          <Link href="/map/lagos" className={styles.publicLink}>
            <AdminIcon name="external" />
            <span>Open public map</span>
          </Link>
          <div className={styles.previewNote}>
            <span className={styles.previewDot} />
            Interface preview<p>Sample data. Changes reset on refresh.</p>
          </div>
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
            <span>Workspace</span>
            <span className={styles.breadcrumbSlash}>/</span>
            <strong>{active?.label ?? "Admin"}</strong>
          </div>
          <span className={styles.demoBadge}>
            <span />
            Demo workspace
          </span>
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
