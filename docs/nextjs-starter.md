# Next.js project checklist

Reusable Windows/PowerShell guide. Replace example names with your project's name.

## 1. Create the app

Keep projects under `C:\Users\USER\project`. Next.js runs with Node.js; WAMP is not needed.

```powershell
cd C:\Users\USER\project
npx.cmd create-next-app@latest my-project
cd my-project
```

This creates the app directly in `my-project`. Avoid generating another app inside it. For an existing empty folder, run `npx.cmd create-next-app@latest .` inside it instead.

Choose TypeScript, ESLint, `src/`, App Router and the default `@/*` alias. For our learning setup, choose no Tailwind, React Compiler or Cache Components; use CSS/CSS modules. Include AGENTS.md if using coding agents; feedback is optional. Prompts can change.

Use `npm.cmd` and `npx.cmd` in PowerShell to avoid the script-policy issue we encountered.

## 2. Know the structure

| Location | Purpose |
| --- | --- |
| `src/app/` | Pages, layouts and routes. `map/[location]/page.tsx` handles URLs such as `/map/lagos`. |
| `src/components/` | Reusable interface pieces. |
| `src/lib/` | Shared logic and helpers. |
| `src/data/` | Public data. Never private research or credentials. |
| `public/` | Public images, icons and other assets. |
| `docs/` | Project notes and guides. |
| `package.json` | Dependencies and commands. |
| `package-lock.json` | Exact dependency versions; commit it. |
| `.env.local` | Local environment values; keep it out of Git. |
| `.env.example` | Variable names with safe placeholders; can be committed. |

Add folders when needed. Keep a separately deployed Go API in its own repository, such as `my-project-api`.

Check `.gitignore` excludes `node_modules/`, `.next/`, `.vercel/`, `.env*`, logs and generated files, while allowing `!.env.example`. Ignoring a file does not remove it from earlier commits. Values prefixed `NEXT_PUBLIC_` are exposed to the browser, so they must never contain secrets.

## 3. Run and check locally

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`. Keep that terminal running; use another for Git. Stop the server with Ctrl+C when finished.

Before publishing:

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd audit
```

Lint checks code rules; build checks compilation, TypeScript and production output. Add a `lint` script running `eslint` if the generator did not create one. Audit checks known dependency advisories; investigate findings instead of blindly using `audit fix --force`.

Also test user actions, mobile layout, refresh and error states. A successful build does not prove every feature works. Add automated tests when meaningful business logic or regressions need protection.

## 4. Connect GitHub once

Run `git status`. The generator normally initializes Git; use `git init -b main` only if this folder is not already a repository.

Review files and `.gitignore` before staging:

```powershell
git add .
git diff --cached --stat
git diff --cached
git commit -m "feat: set up Next.js frontend"
```

If a diff opens in a pager, press `q` to leave. Staging selects changes for the next commit; it does not move them between branches.

Create an empty GitHub repository, then connect it:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Use `git remote -v` to check an existing remote rather than adding it again. `-u` remembers the upstream, so later pushes can use `git push`.

## 5. Deploy on Vercel once

Import the GitHub repository into one Vercel project. Choose Next.js, use a lowercase project name and set Root Directory to the folder containing `package.json` (`./` for our frontend repository).

Add environment variables when the app needs them. Configure Preview and Production values in Vercel; local `.env.local` is not uploaded through Git. Deploy and test the live URL. Redeploy after changing environment values.

## 6. Repeat for each feature

Start from an up-to-date, clean `main`:

```powershell
git switch main
git pull origin main
git switch -c feat/feature-name
```

Make changes, run checks and review `git diff`. Then stage the intended files:

```powershell
git add src/components/Example.tsx
git diff --cached
git commit -m "feat: describe the change"
git push -u origin feat/feature-name
```

Replace the example file path. Use `git add .` when all reviewed changes belong together.

On GitHub, create a pull request with base `main` and compare `feat/feature-name`. Describe the change and validation. Test Vercel's preview, resolve failed checks, then merge. Opening a pull request does not update `main`.

After merging, test the production URL and update locally:

```powershell
git switch main
git pull origin main
```

Optional cleanup: `git branch -d feat/feature-name` deletes a merged local branch. GitHub's Delete branch button deletes the remote branch separately. Use `git branch` to list local branches or `git branch --show-current` to see the current one.

## 7. Operate and improve

Check deployment logs when something fails, monitor service usage and maintain dependencies. When real user data is introduced, add access controls, backups and error monitoring before launch. Update this guide as the backend and database are added.

## Commi milestone completed

Next.js frontend and folder structure, ignored local files, local lint/build checks, GitHub repository, Vercel deployment, feature branch, preview review, pull request merge and production verification.

Current app includes the landing page, Lagos map, place search, saved preferences and a local demo heatmap. The feedback form is a preview and does not send messages.

The admin at `/admin` is an interface-only preview with sample data that resets on refresh. Go and Supabase integration were reset so they can be rebuilt as learning exercises. See [go-backend-learning-guide.md](go-backend-learning-guide.md) for that separate guide and [admin-setup.md](admin-setup.md) for the current dashboard status.
