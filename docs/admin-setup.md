# Admin interface status

The dashboard is an interface preview again. Open `/admin` while the Next.js development server is running.

- Overview, Communities, Preferences, Map data and Feedback pages remain.
- Buttons, forms, draft previews and sample feedback operate in browser memory.
- Refreshing resets the sample data.
- Preview actions do not affect the public map or a database.
- Login, Go API requests and live feedback submission are disconnected.

Use sample information here. The preview is not a protected admin system.

The public Lagos map has its original local demo heatmap again. Its preference choices can still be remembered in the browser. The landing-page feedback form explicitly reports that messages are not sent.

## Backend learning

Follow [go-backend-learning-guide.md](go-backend-learning-guide.md) to install Go yourself, build an endpoint, connect Supabase and gradually replace the mock actions.

Supabase project `commi-dev` and your Auth user were retained. The Commi app tables, functions, membership rules and setup migration records were reset. Existing project-level settings and API keys were retained; the frontend no longer uses them.

The previous backend, environment files and portable Go SDK were backed up outside the project. No changes have been committed or deployed.
