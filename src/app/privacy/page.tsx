import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy | Commi" };

export default function PrivacyPage() {
  return <LegalPage title="Privacy policy">
    <section><h2>About this policy</h2><p>Commi helps people explore and contribute information about communities in Nigeria. This policy explains how Commi handles information when you use the website. For privacy questions or requests, contact <a href="mailto:boazdaboh@gmail.com">boazdaboh@gmail.com</a>.</p></section>
    <section><h2>Information we collect</h2><ul>
      <li><strong>Account details:</strong> your name, email address and, when provided, state of residence. If you use Google sign-in, Google provides account information such as your name and email to help authenticate you.</li>
      <li><strong>Research:</strong> ratings, reviews, area names, timestamps and votes you submit. Research is associated with your account.</li>
      <li><strong>Location:</strong> if you choose to rate your location and allow access, your browser sends your device’s coordinates to Commi to identify your local government and nearby communities. You can also adjust the location on the map. We store rounded, approximate coordinates for research and community matching; a new community’s approximate location may appear publicly on the map.</li>
      <li><strong>Saved activity:</strong> places, preferences, comparison history and research drafts. Some information is stored in your browser and, when signed in, synced to your account.</li>
      <li><strong>Feedback:</strong> the message and email address you provide in the feedback form.</li>
      <li><strong>Technical information:</strong> our hosting, authentication and map providers may receive information such as your IP address and browser details when your device connects to their services.</li>
    </ul></section>
    <section><h2>How we use information</h2><p>We use this information to manage accounts, show and compare communities, process and moderate contributions, calculate scores, save your choices, respond to feedback, maintain security and operate the service. We use approximate locations to match research to areas and apply the nearby rating limit.</p><p>Google account information is used for signing in and maintaining your Commi account. We do not use Google account information to access your Gmail or Google Drive.</p></section>
    <section><h2>What other people can see</h2><p>Approved research can appear in the public feed with your displayed author name, review, ratings and community. Scores may be combined with other research and displayed on the map. Do not include private information in a review. Community names and approximate map positions may also be public.</p></section>
    <section><h2>Service providers</h2><p>Commi uses Supabase for its database and authentication, Google for optional sign-in, Vercel for hosting, and map services including OpenFreeMap and OpenStreetMap data. These services process information to provide their functions and may process it outside Nigeria. See <Link href="/data-sources">Data sources</Link> for map attribution.</p></section>
    <section><h2>Cookies and browser storage</h2><p>Supabase authentication cookies keep you signed in. Commi also uses browser storage for preferences, saved places, comparisons, research drafts and sign-in attempt limits. We store whether you have dismissed the storage notice in your browser. You can clear cookies and site storage in your browser settings; this may sign you out or remove information stored only on your device.</p><p>Information is kept while needed to operate Commi, handle requests and maintain security, subject to applicable legal requirements. Browser copies can remain on a device until its storage is cleared.</p></section>
    <section><h2>Your choices and rights</h2><p>You can edit or delete your research from <Link href="/commi-research/submissions">My research</Link>, change saved places and preferences, and control location permission through your device or browser. To request access, correction or deletion of other personal information, including your account, email <a href="mailto:boazdaboh@gmail.com">boazdaboh@gmail.com</a>. Some information may need to be retained where required or permitted by law. You may also raise a privacy complaint with the <a href="https://ndpc.gov.ng/">Nigeria Data Protection Commission</a>.</p></section>
    <section><h2>Changes and contact</h2><p>We may update this policy as Commi changes. The date above shows when it was last updated. For privacy questions or requests, email <a href="mailto:boazdaboh@gmail.com">boazdaboh@gmail.com</a>.</p></section>
  </LegalPage>;
}
