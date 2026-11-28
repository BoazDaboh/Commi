import type { ReactNode } from "react";
import Link from "next/link";
import BackButton from "@/components/maps/BackButton";
import ClientNav from "@/components/maps/ClientNav";
import styles from "@/app/legal.module.css";

export default function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand}>commi<span>.</span></Link><div className={styles.headerActions}><BackButton /><ClientNav /></div></header>
    <article className={styles.content}><h1>{title}</h1><p className={styles.updated}>Last updated: 28 November 2026</p>{children}</article>
  </main>;
}
