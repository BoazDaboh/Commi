"use client";

import { useRouter } from "next/navigation";
import { CommunityForm, ScoresForm } from "./AdminEditor";
import { useAdmin } from "./AdminStore";
import styles from "./admin.module.css";

export default function CommunityEditPage({ id, mode }: { id: string; mode: "edit" | "scores" }) {
  const router = useRouter();
  const { communities, databaseStatus, error } = useAdmin();
  const community = communities.find((item) => item.id === id);
  const back = () => router.push("/admin/communities");
  return <>
    <div className={styles.pageHeading}><div>
      <div className={styles.eyebrow}>COMMUNITIES / {mode === "scores" ? "SCORES" : "EDIT"}</div>
      <h1>{community ? (mode === "scores" ? community.name : "Edit community") : "Community"}</h1>
      {community && <p>{community.name} · {community.area}, {community.state ?? "Lagos"}</p>}
    </div></div>
    {databaseStatus === "loading" ? <p>Loading community…</p> : databaseStatus === "offline" ? <p role="alert">Could not load communities. Check your connection and refresh.</p> : !community ? <p>Community not found.</p> :
      <section className={mode === "scores" ? styles.scoreEditorPage : `${styles.panel} ${styles.editorPage}`} aria-label={mode === "scores" ? "Edit scores" : "Edit community"}>
        {error && <p className={styles.editorError} role="alert">{error}</p>}
        {mode === "scores" ? <ScoresForm community={community} onClose={back} /> : <CommunityForm community={community} onClose={back} />}
      </section>}
  </>;
}
