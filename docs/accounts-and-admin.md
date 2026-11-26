# Accounts and admin access

The client and admin have separate entry pages (`/login` and `/admin-login`) but use the same Supabase accounts. Register and confirm the email address. Public sign-ups do not automatically receive admin access.

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `COMMI_ADMIN_EMAILS` in the web app's `.env.local`. Set the last value to a comma-separated list of verified administrator emails. Restart both the Next.js server and the Go API after changing it. The Go API reads this file when started from the `api` directory, whether it is inside the repository or a sibling of the web directory; environment variables can also be supplied directly. An empty allowlist denies all administrator access.

For deployment, configure the same variables in the hosting environment. The local Go API listens only on loopback; any separately deployed API must enforce the same verified-user and administrator authorization before accepting writes.

The Google provider must be enabled in Supabase with Google OAuth credentials. Add the Supabase callback URI in Google Cloud and the app's `/auth/callback` URL to Supabase's redirect allowlist. See [Supabase's Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

Saved places are in `public.saved_places` with user-specific row-level security. Existing browser-only saved places are imported on the first successful sign-in. Sample research votes and bookmarks remain browser-only.

The login page limits failed password attempts to five per email in the current browser, followed by a 15-minute pause. This is a user-interface limit, not a service-wide security control. `docs/password-attempt-hook.sql` provides the service-side hook prepared in the connected project; Supabase's Password Verification Attempt hook requires a Teams or Enterprise plan and must be enabled in Authentication → Hooks before it applies across devices. Once enabled, a lock lasts 15 minutes even after a password reset.
