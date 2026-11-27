"use client";

import ArrowUpRight from "@/components/ArrowUpRight";


import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import styles from "@/app/page.module.css";

export default function FeedbackForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const community = new URLSearchParams(window.location.search).get("feedback_community");
    if (community && detailsRef.current && !detailsRef.current.value) detailsRef.current.value = `About ${community}: `;
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const message = String(values.get("details") ?? "").trim();
    const email = String(values.get("email") ?? "").trim();
    const community = new URLSearchParams(window.location.search).get("feedback_community");
    const prefix = community ? `About ${community}:` : "";
    if (message.length < 10 || !email || (prefix && message === prefix)) { setStatus("Enter your email and describe the issue."); return; }
    setBusy(true); setStatus("");
    try {
      const { error } = await createClient().from("feedback_messages").insert({ email, message });
      if (error) throw error;
      form.reset(); setStatus("Feedback sent. Thank you!");
    } catch { setStatus("Could not send feedback. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <form
      className={styles.feedbackForm}
      onSubmit={submit}
      aria-label="Share feedback"
    >
      <div className={styles.feedbackBlock}>
        <label htmlFor="feedback-details" className={styles.srOnly}>
          Your thoughts
        </label>
        <textarea
          ref={detailsRef}
          id="feedback-details"
          name="details"
          placeholder="Your feedback"
          rows={6}
          minLength={10}
          maxLength={3000}
          required
          onChange={() => setStatus("")}
        />
        <hr className={styles.feedbackDivider} />
        <label htmlFor="feedback-email" className={styles.srOnly}>
          Your email
        </label>
        <input
          id="feedback-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Your email"
          required
          maxLength={254}
          onChange={() => setStatus("")}
        />
      </div>
      <div className={styles.feedbackActions}>
        <button type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send feedback"} <span aria-hidden="true"><ArrowUpRight /></span>
        </button>
      </div>
      <p className={styles.feedbackStatus} role="status">
        {status}
      </p>
    </form>
  );
}
