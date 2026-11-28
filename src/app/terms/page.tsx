import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of use | Commi" };

export default function TermsPage() {
  return <LegalPage title="Terms of use">
    <section><h2>Using Commi</h2><p>These terms apply when you use Commi to explore communities, save places or contribute research. Our <Link href="/privacy">privacy policy</Link> explains how we handle information.</p></section>
    <section><h2>Accounts</h2><p>Some features require an account. Provide accurate information, keep your login details secure and do not access someone else’s account without permission. Email <a href="mailto:boazdaboh@gmail.com">boazdaboh@gmail.com</a> if you believe your account has been compromised.</p></section>
    <section><h2>Contributions</h2><p>Share honest observations you have the right to provide. Do not submit private information about others, unlawful content, harassment, impersonation, spam or deliberately misleading ratings. Do not attempt to manipulate votes or bypass contribution limits.</p><p>You retain rights to content you submit. You allow Commi to store, moderate, display and use your contributions to operate the service, including combining ratings into community scores. Approved reviews and your displayed author name may be visible to others. You can edit or delete your research in <Link href="/commi-research/submissions">My research</Link>.</p></section>
    <section><h2>Research and moderation</h2><p>Research may be reviewed, approved, rejected or removed, and voting can affect whether it remains visible. We may restrict accounts or content to protect the service and its users. A contribution is subject to the nearby rating limit.</p></section>
    <section><h2>Community information</h2><p>Commi’s maps, names, boundaries and scores may be incomplete, approximate, out of date or based on individual opinions. Check important details independently before making decisions about housing, travel or safety. Data from other providers is subject to its own licences; see <Link href="/data-sources">Data sources</Link>.</p></section>
    <section><h2>Availability and changes</h2><p>Commi is under development. Features and coverage may change or become unavailable. We may update these terms as the service develops; the date above shows when they were last updated.</p></section>
    <section><h2>Contact</h2><p>For questions about these terms or the service, email <a href="mailto:boazdaboh@gmail.com">boazdaboh@gmail.com</a>.</p></section>
  </LegalPage>;
}
