# Terminal, Git, debugging and deployment

Windows + VS Code + PowerShell. Stack: Next.js/TypeScript frontend, Go API, Supabase PostgreSQL later. Updated: 20 November 2026.

Use this as a reference, one section at a time. Commands below assume the current Commi folders. Replace names and paths for another project. Text in `YOUR-...` is a placeholder.

## 1. Daily startup

Open VS Code's Terminal menu and choose New Terminal. Use separate terminals for each running server and another for Git.

**Terminal 1: frontend**

```powershell
cd C:\Users\USER\project\commi_project\web
npm.cmd run dev
```

Open `http://localhost:3000`. If that port is occupied, read the terminal for the actual URL.

**Terminal 2: backend**

```powershell
cd C:\Users\USER\project\commi_project\api
go run ./cmd/api
```

Open `http://127.0.0.1:8080/health` or `/communities`.

| Action | What to do |
| --- | --- |
| Stop a server | Press Ctrl+C in its terminal. |
| Change frontend code | Save. Next.js normally reloads automatically. |
| Change Go code | Save, stop the API, then run it again. |
| Run Git while servers work | Use another terminal. |
| Resume tomorrow | Start the servers again. They stop when their processes end. |

`localhost` means this computer. Port numbers identify different services. Your local website is separate from the deployed website.

## 2. Terminal basics

PowerShell is the shell interpreting your commands. VS Code supplies the terminal window. Git Bash is another shell with different file-management commands; these examples use PowerShell.

### Moving around and working with files

| Command | Meaning |
| --- | --- |
| `Get-Location` | Show your current folder. |
| `Get-ChildItem` | List its files and folders. |
| `Get-ChildItem -Force` | Include hidden items, such as `.git`. |
| `cd "C:\Users\USER\project"` | Go to an absolute path. Quote paths with spaces. |
| `cd web` | Enter the `web` folder inside your current folder. |
| `cd ..` | Go up one folder. |
| `mkdir terminal-practice` | Create a folder. |
| `New-Item -ItemType File -Path notes.txt` | Create an empty file. |
| `Get-Content -LiteralPath .\notes.txt` | Read a file. Avoid displaying secret files in shared terminals. |
| `code .` | Open this folder in VS Code, if its `code` command is installed. |
| `Rename-Item -LiteralPath notes.txt -NewName learning-notes.txt` | Rename a file. |
| `Move-Item -LiteralPath learning-notes.txt -Destination .\archive\` | Move it into an existing `archive` folder. |
| `Copy-Item -LiteralPath learning-notes.txt -Destination backup.txt` | Copy it under a new name. |
| `Get-Help Move-Item -Examples` | See usage examples. |
| `Clear-Host` | Clear the display, keeping files and processes intact. |

Run file examples in a practice folder containing those example files. Don't paste the whole table as one procedure.

For deletion, verify your location and preview the exact target first:

```powershell
Get-Location
Get-Item -LiteralPath .\old-notes.txt
Remove-Item -LiteralPath .\old-notes.txt -WhatIf
```

If the preview is correct, repeat the last command without `-WhatIf`. For a folder and everything inside it, the equivalent is `Remove-Item -LiteralPath .\old-folder -Recurse -WhatIf`. Check that folder's contents first. Terminal deletion normally bypasses the Recycle Bin.

### Symbols you keep seeing

| Symbol | Meaning in context |
| --- | --- |
| `.` | Current folder: `code .`, `git add .`. |
| `..` | Parent folder: `cd ..`. |
| `\` or `/` | Path separators. Windows commonly uses `\`; Git and Go examples commonly use `/`. |
| `-` | Usually introduces an option: `-Force`, `-m`, `-u`. Inside a name, it is just a character. |
| `--` | Often introduces a long option: `git --version`. Options differ by command. |
| `_` | Usually part of a name, such as `commi_project`. |
| `"..."` | Groups text with spaces into one argument. |
| `*` | Wildcard matching multiple names. `-LiteralPath` treats a path literally. |
| `#` | Starts a PowerShell comment outside quoted text. |
| `$env:NAME` | A process environment variable in PowerShell. |

`cmd/api` is a Go folder convention for an executable entry point. `npm.cmd` is the Windows command launcher for npm. These uses of `cmd` are separate.

## 3. Understand the run commands

Run npm commands inside `web`, where `package.json` lives. Run Go commands inside `api`, where `go.mod` lives.

| Command | When to use it |
| --- | --- |
| `node .\price-calculator.js` | Execute a standalone JavaScript practice file. |
| `npm.cmd install` | Install dependencies when creating the project or intentionally changing them. |
| `npm.cmd ci` | Install exactly from an existing lockfile, such as after cloning. Replaces `node_modules`. |
| `npm.cmd run dev` | Start Next.js development mode. |
| `npm.cmd run lint` | Run the project's ESLint check. |
| `npx.cmd tsc --noEmit` | Check TypeScript without generating JavaScript output. |
| `npm.cmd run build` | Create the production build. It does not start the website. |
| `npm.cmd run start` | Serve an already-created production build locally. |
| `npm.cmd audit` | Review known dependency advisories. |
| `npm.cmd outdated` | Show available dependency versions. |
| `go run ./cmd/api` | Compile and run the API for development. |
| `go fmt ./...` | Format Go packages in this module. |
| `go vet ./...` | Check for common Go mistakes. |
| `go test ./...` | Run Go tests. “No test files” means none were written yet. |
| `go mod tidy` | Reconcile dependencies with imports; review resulting changes. |

Our npm scripts are defined in `package.json`. A different project may use different names. Don't reinstall dependencies every time you start work.

To try the frontend production build locally, stop its development server first:

```powershell
npm.cmd run build
npm.cmd run start
```

To produce and run a Windows Go executable, from `api`:

```powershell
New-Item -ItemType Directory -Path bin -Force
go build -o bin/commi-api.exe ./cmd/api
.\bin\commi-api.exe
```

Stop any existing API on port 8080 first. The executable contains the compiled Go program. Rebuild it after changing source code. Commit source files, not `bin/`.

## 4. Debug in a repeatable order

1. Save your changes and reproduce the exact action that fails.
2. Check the terminal folder, URL, port and HTTP method.
3. Read the first useful error in the server terminal and browser console.
4. Test the failing layer directly. Does the API work without the frontend?
5. Change one suspected cause, restart if needed, and repeat the same test.
6. Record the cause and fix if it is likely to recur.

In browser DevTools, **Console** shows browser errors. **Network** shows requests: inspect the URL, method, status and response. In VS Code, breakpoints pause execution so you can inspect variables; Go debugging uses the Go extension and its debugger tools.

### Test the API directly

Keep the Go server running. In another PowerShell terminal:

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8080/health
Invoke-RestMethod -Uri http://127.0.0.1:8080/communities
```

Expected now: health reports `ok`; communities returns the two sample communities. These responses are hard-coded, not database records.

| Symptom | First checks |
| --- | --- |
| Connection refused | Server stopped, wrong port or server failed during startup. Read its terminal. |
| API returns 404 | Check the path and method. Register routes before `ListenAndServe`, then restart Go. |
| API returns 405 | The route exists but does not accept that HTTP method. |
| 400 / 401 / 403 | Invalid input / missing or invalid login / insufficient permission. Read the response. |
| 500 | Server-side failure. Check API logs for the underlying error. |
| Old Go response after editing | Save, stop and restart. A running executable does not update itself. |
| Address already in use | Another process owns that port. Find its terminal and stop it if appropriate. |
| `npm.ps1` scripts disabled | Use `npm.cmd` and `npx.cmd` in PowerShell. |
| `ENOENT` or `ENOLOCK` from npm | Check you are in `web`, with `package.json` and the expected lockfile. |
| `git` or `go` not recognized | Restart VS Code after installation, then check installation/PATH. |
| Works in incognito only | Try disabling extensions for localhost. ColorZilla previously changed our HTML and caused hydration warnings. |
| Browser reports CORS, direct API test works | Configure the Go API to allow the intended frontend origin and handle preflight requests. CORS is not authentication. |
| Windows works but deployment fails | Check filename letter case, runtime version, environment values and build logs. |

To inspect the owner of port 8080 without stopping anything:

```powershell
Get-NetTCPConnection -LocalPort 8080 -State Listen
```

The `OwningProcess` column is a process ID (PID). If no listener exists, the first command may report no matching objects.

### Stop a server that stayed running

Ctrl+C affects the command in that terminal. Another instance in a different terminal or background session may remain running. Find the listener using the command above, then replace `12345` below with its current `OwningProcess` number:

```powershell
Get-CimInstance Win32_Process -Filter "ProcessId = 12345" | Select-Object ProcessId, Name, CommandLine
```

Confirm it is the intended project server before stopping it:

```powershell
Stop-Process -Id 12345
```

This immediately terminates that process. Finish pending saves first. IDs change between runs; never reuse an old ID without checking it. Avoid stopping all Node or Go processes, which could interrupt other projects.

Check the port again:

```powershell
Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
```

No output means no server is listening on that port. Substitute the relevant port: Commi API `8080`, Commi frontend usually `3000`, Git/Me frontend `3015`, Git/Me Go companion `47821`. Git/Me's frontend and companion start separately; starting the frontend can reconnect to a companion that was already running. Use `pnpm.cmd` in PowerShell for projects migrated to pnpm if `pnpm.ps1` is blocked, just as these npm examples use `npm.cmd`.

For dependency warnings, read `npm.cmd audit` and identify the affected package. Avoid blindly using `audit fix --force`: it can introduce incompatible upgrades. An update should be followed by lint, build and feature checks.

## 5. Git: save, share and review

Each of our `web` and `api` folders has its own Git repository. Run Git commands in the repository you intend to update. The parent `commi_project` groups them locally.

```text
Edit files -> git add -> git commit -> git push
               stage      local       GitHub
```

Staging selects the content for the next commit. A branch names a line of commits. Staging does not move files between branches.

### Check where you stand

| Command | What it tells you |
| --- | --- |
| `git status` | Current branch, changed files and staging status. |
| `git branch --show-current` | Current branch name only. |
| `git branch` | Local branches; `*` marks the current one. |
| `git branch -a` | Local branches and known remote-tracking branches. |
| `git remote -v` | Connected GitHub repository addresses. |
| `git diff` | Changes not staged yet. |
| `git diff --cached` | Changes selected for the next commit. |
| `git log --oneline -5` | Last five commits. |

Press `q` if Git opens a scrolling viewer. LF/CRLF notices concern line endings, not a failed commit. Check `git status` after commands.

### One-time setup for a new repository

First check `git status`. Use `git init -b main` only if this project is not already in a repository. Create `.gitignore` before staging.

After reviewing, staging and making the first commit, create an empty GitHub repository and connect it:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Do not add `origin` again if it already exists. `-u` remembers the upstream, so later pushes on that branch can use `git push`.

### Repeat for a feature

Start with a clean working tree. If changes already exist, inspect them before switching branches; don't discard them just to follow a checklist.

```powershell
git switch main
git pull --ff-only origin main
git switch -c feat/community-search
```

Make the feature, test it, then review and save it:

```powershell
git diff
git add .
git diff --cached
git commit -m "feat: add community search"
git push -u origin feat/community-search
```

Use `git add .` when all reviewed changes belong together. Use a specific path to stage one file. If you edit again after staging, run `git add` again to include that newer content.

On GitHub:

1. Open a pull request, base `main`, compare `feat/community-search`.
2. Describe what changed and how you tested it.
3. Review the diff and frontend preview deployment, when available.
4. Merge once ready. This changes `main` on GitHub.

Then update locally:

```powershell
git switch main
git pull --ff-only origin main
```

`--ff-only` stops if histories have diverged instead of creating an unexpected merge. If it stops, inspect before proceeding.

Optional cleanup: `git branch -d feat/community-search` removes a merged local branch. After a squash merge, Git may still refuse deletion; inspect rather than forcing it. Deleting the remote branch on GitHub is separate. `git fetch --prune` updates remote-tracking references and removes stale ones.

### Clone, fork, pull and recovery

| Action | Meaning |
| --- | --- |
| Clone | Download a repository and its Git history to your computer. |
| Fork | Create your own GitHub copy of another repository to develop changes independently. |
| Pull | Bring remote changes into your current local branch. |
| Pull request | Propose merging one branch into another; it does not merge automatically. |
| `git restore --staged README.md` | Unstage that file while keeping its edits. |
| `git revert COMMIT_HASH` | Create a new commit reversing an earlier commit; review it and test before pushing. |

On another computer, install your tools, clone the repositories, run `npm.cmd ci` in `web`, restore environment values privately, then start the services. A fresh `go run` downloads required Go modules. Uncommitted files and ignored local secrets are not recovered from GitHub.

Public repository pushes, branches, commits and pull requests are visible to others. Earlier README versions remain in history. `.gitignore` is normally public; it contains exclusion rules, not the secret values. Git tracks files and their paths, not empty folders or files outside its repository.

## 6. Environment files and secrets

| Location | Purpose |
| --- | --- |
| `web/.env.local` | Local Next.js environment values, if needed. |
| `api/.env` | Local Go values, once we implement loading them. |
| `.env.example` in each repo | Committed variable names with safe placeholders. |
| Vercel environment settings | Values used by deployed Next.js. |
| Render environment settings | Values used by deployed Go. |

An environment variable is a named configuration value. A secret is a sensitive value such as a password or privileged API key. Not every variable is secret.

Next.js loads its environment files; Go does not automatically read `.env`. We will explicitly add loading or supply process variables during that lesson. Restart local services after environment changes.

When frontend API integration is written, one possible public setting is:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8080
```

This variable has no effect until code reads it. `NEXT_PUBLIC_` values are exposed to browsers and generally fixed into the frontend build. Use a deployed HTTPS API URL in production, then rebuild/redeploy after changing it. See [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables) and [Vercel environment settings](https://vercel.com/docs/environment-variables).

Keep database passwords and Supabase secret/service-role keys on the backend. A publishable key can be used in a frontend with correctly designed access policies. Secret keys bypass RLS, so the Go API must enforce permissions on privileged operations. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

If a secret was pushed, rotate/revoke it immediately. Adding it to `.gitignore` afterwards does not remove it from history.

## 7. Deployment stages

```text
Local development -> checks -> feature branch -> review/preview
                 -> merge -> production deployment -> live checks

Planned data flow:
Browser -> Next.js on Vercel -> Go API on Render -> PostgreSQL on Supabase
```

Local runs on your PC. Preview is a hosted candidate for review. Production is the live version used by visitors. Configure preview to use test data rather than allowing experiments to change live business data.

**Current status:** the frontend has an existing Vercel project. Go runs locally with sample endpoints. The admin uses in-memory demo data. Go, Supabase and admin authentication are not connected yet. The steps below describe the future release process, not completed setup.

### A. Check before release

From `web`:

```powershell
npm.cmd run lint
npm.cmd run build
```

From `api`:

```powershell
go fmt ./...
go vet ./...
go test ./...
go build -o bin/commi-api.exe ./cmd/api
```

Review formatting changes too. A successful build confirms compilation, not complete correctness. Test the actual flow: city search, selected preferences, refresh, mobile layout and error handling. As the backend develops, add tests for validation, scoring and access permissions. The Next.js project currently has no automated test script.

### B. Frontend on Vercel

For a new project, import its GitHub repository once, select Next.js and use a lowercase project name. Root Directory should contain `package.json`, which is the repository root for our separate `web` repo. For Commi, keep using its existing Vercel project.

Use framework build defaults unless the app requires an override. Select the appropriate Node.js version and add required environment values for Preview and Production. Git pushes normally trigger deployments: feature branches produce previews, while the configured production branch, usually `main`, produces production releases. See [Vercel Git deployments](https://vercel.com/docs/git).

Test the preview URL before merging. After merging, check that the production deployment succeeded and the live site shows the intended change. A GitHub push alone is not proof that deployment succeeded.

### C. Go API on Render, when ready

**Prepare the listener first.** Our current `127.0.0.1:8080` listener is local-only. For Render, read its `PORT` environment variable and listen on all interfaces. Later, add `"os"` to the imports and replace the current listener lines with this pattern:

```go
port := os.Getenv("PORT")
if port == "" {
    port = "8080"
}

log.Printf("API listening on port %s", port)
log.Fatal(http.ListenAndServe(":"+port, mux))
```

Keep route registration above these lines. This pattern is a deployment preparation step; the guide has not changed your Go file.

Push the reviewed API to its own GitHub repository, then create a Render Web Service with these settings:

| Setting | Value for our API layout |
| --- | --- |
| Repository | Your Go API repository |
| Branch | `main`, or your chosen release branch |
| Runtime | Go |
| Root Directory | Repository root, containing `go.mod` |
| Build Command | `go build -o commi-api ./cmd/api` |
| Start Command | `./commi-api` |
| Health Check Path | `/health` |
| Environment | Add the backend values its code actually reads. |

Render builds a Linux executable from source. Do not upload the Windows `.exe`. Confirm its available Go toolchain supports your `go.mod` version. See [Render native runtimes](https://render.com/docs/native-runtimes).

After deployment, test the service's HTTPS `/health` and `/communities` URLs directly. Render requires a public web service to bind to `0.0.0.0` and its assigned port; the `:port` pattern above listens on all interfaces. See [Render web services](https://render.com/docs/web-services).

Free web services sleep after inactivity, causing a delay when the next request wakes them. Choose a suitable paid instance when continuous availability matters. Verify current limits before choosing a plan: [Render free services](https://render.com/docs/free).

### D. Database and frontend connection, after those lessons

1. Connect Go to the intended Supabase environment using private backend configuration.
2. Keep reviewed schema changes as versioned migrations and back up important data before applying them.
3. Enable RLS on exposed tables and define appropriate policies and grants. Test as intended users. See [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security).
4. Protect admin operations on the backend. A hidden admin URL or frontend login screen alone does not authorize database writes.
5. Set the frontend's API URL to the deployed Go HTTPS URL, implement its requests, and redeploy Next.js.
6. If the browser calls Go directly, allow the intended frontend origins in Go's CORS configuration, including the review setup you choose. Don't allow arbitrary origins for privileged requests.
7. Test the complete flow, including logged-out and unauthorized requests. Check that saved records persist after refreshing.

The API must run before frontend integration can reach it. Deploy compatible backend changes before frontend features that depend on them.

## 8. After deployment

Check the live page, a direct URL refresh and an actual API request. Watch Vercel build/runtime logs and Render logs for failures. Monitor usage, database growth and unexpected errors.

If a release breaks the app, restore a known working deployment through the host's available rollback tools or revert the faulty Git commit and redeploy. A code rollback does not undo database changes or recover deleted data; plan database recovery separately.

Daily habit: start services, check `git status`, build one feature, test, review the diff, commit a coherent change, and deploy when ready. Update this guide as each backend lesson becomes part of the real setup.

Related notes: [Next.js starter](nextjs-starter.md), [Go/backend learning](go-backend-learning-guide.md), [admin status](admin-setup.md).
