# Go and backend API learning guide

Work through one lesson at a time. Read the reason, run the step yourself, and check the result before continuing. This is our reference for rebuilding Commi's backend together, not a command list to run all at once.

## Starting point after the reset

- The landing page, Lagos map and admin interface remain in `web/`.
- The map uses local demo data. The admin preview resets on refresh; feedback is not sent.
- The previous Go API, environment files and portable Go installation are archived outside the project.
- Supabase project `commi-dev` and your Auth user remain. The app tables, functions, admin membership and setup migration records have been cleared.
- No backend is running or connected. There is no active `api/` folder yet.

Your Supabase account signs you into Supabase itself. Your Auth user is a potential Commi app login. Keeping that user does not grant admin access; we will build that access rule during the authentication lesson.

## The flow we are learning

```text
Go source files -> go build -> executable -> start it -> HTTP server

Next.js interface -> HTTP request -> Go handler -> Supabase -> JSON response
```

Go is the language. The Go API is the program we write. Supabase supplies PostgreSQL and authentication. The frontend displays the API's response.

## Lesson 1: install Go yourself

1. Follow the [official Windows installation instructions](https://go.dev/doc/install). Use the Windows amd64 MSI for this PC.
2. Close and reopen VS Code so its terminal gets the updated PATH.
3. Run:

```powershell
go version
```

**Pass:** it prints a Go version. If it says the command is not recognised, fix installation/PATH before creating the API.

Install the official [Go extension for VS Code](https://marketplace.visualstudio.com/items?itemName=golang.Go). Open a `.go` file and install the extension's missing tools when prompted. These provide completion, diagnostics and debugging. Local learning does not require a paid tool.

## Lesson 2: create the backend project

From the parent folder, create the API alongside the frontend:

```powershell
cd C:\Users\USER\project\commi_project
mkdir api
cd api
git init -b main
go mod init commi/api
New-Item -ItemType Directory -Path cmd/api -Force
New-Item -ItemType File -Path cmd/api/main.go
```

Run creation commands once. `go mod init` creates `go.mod`, which identifies the Go module; it does not start a server. Git initialisation does not commit anything.

Before creating any real environment file, add this to `api/.gitignore`:

```gitignore
.env
.env.*
!.env.example
bin/
*.exe
```

**Pass:** `go.mod`, `.gitignore` and `cmd/api/main.go` exist. `git status` lists source files, with no credentials.

## Lesson 3: write your first HTTP endpoint

Put this in `cmd/api/main.go`, then we will explain it line by line:

```go
package main

import (
    "encoding/json"
    "log"
    "net/http"
    "time"
)

func main() {
    mux := http.NewServeMux()
    mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("Content-Type", "application/json")
        json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
    })

    server := &http.Server{
        Addr:              "127.0.0.1:8080",
        Handler:           mux,
        ReadHeaderTimeout: 5 * time.Second,
    }
    log.Println("API listening at http://127.0.0.1:8080")
    log.Fatal(server.ListenAndServe())
}
```

From `api/`, run:

```powershell
go run ./cmd/api
```

Keep that terminal open. In another terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/health
```

**Pass:** the response contains `status: ok`. The program is running locally without WAMP or Supabase.

| Code | Meaning |
| --- | --- |
| `package main`, `func main()` | This program has an executable entry point. |
| `mux` | Matches a URL and HTTP method to a handler. |
| `w` | Writes the response. |
| `r` | Contains the incoming request. |
| JSON encoder | Converts Go values into response data the frontend can read. |
| `ListenAndServe` | Keeps the server listening until it stops or fails. |

The [standard HTTP package](https://pkg.go.dev/net/http) already provides these tools. We will learn them before adding a framework.

## Lesson 4: understand run versus build

Stop the running server with Ctrl+C before starting another on the same port.

```powershell
New-Item -ItemType Directory -Path bin -Force
go build -o bin/commi-api.exe ./cmd/api
.\bin\commi-api.exe
```

`go run` compiles and starts a temporary executable. `go build` produces a reusable executable; running that file starts the server. Saving source changes does not update an already running executable. Stop, rebuild and start it again.

**Pass:** the built executable returns the same `/health` response.

## Lessons 5 onward: add one capability at a time

| Lesson | What we build | What you learn | Check before advancing |
| --- | --- | --- | --- |
| 5 | `GET /communities` with two in-memory examples | Structs, slices, functions and JSON field names | Endpoint returns the expected JSON array. |
| 6 | `POST /communities` in memory | Decode a request, validate it, return useful status codes | Valid input succeeds; missing names and invalid coordinates fail. Restarting clears the in-memory data. |
| 7 | First Supabase table and Go read request | Tables, API keys, HTTP clients, grants and RLS | Go reads a public preference from the database. No admin tables are publicly readable. |
| 8 | Save and retrieve a community | Persistent storage, related records and error handling | A saved community remains after restarting the Go server. |
| 9 | Admin login and permissions | Supabase Auth, sessions, verified tokens and admin membership | Logged-out requests fail; non-admin users cannot read or change admin data. |
| 10 | Drafts, publishing and preference matching | Separate private research from public data; calculate scores | Saving a draft leaves the live version intact. Publishing replaces it. Missing scores stay unknown. |
| 11 | Connect the Next.js interface | Fetching, loading states, errors and request origins | A dashboard action calls Go and survives refresh; selected preferences request the published heatmap. |
| 12 | Feedback and deployment | Input limits, private inbox, rate limiting, host configuration | Submit feedback, find it in admin, then verify the same flow after deployment. |

For your three-hour study sessions: use 30 minutes for the concept, 90 minutes to implement, 40 minutes to test/debug and 20 minutes to explain what changed in your own notes. A lesson can take more than one day.

## When we reach Supabase

Reuse `commi-dev`; do not create another project automatically. Check its Table Editor before adding anything. Create one table at a time, beginning with preferences, then introduce:

| Table | Purpose |
| --- | --- |
| `preferences` | The choices users can select. |
| `communities` | Community details and private research notes. |
| `community_scores` | One community's score for one preference. |
| `published_communities` | Approved public data, separate from current drafts. |
| `feedback` | Private submitted messages. |
| `admin_members` | Which verified app users may administer the data. |

We will initially have Go call Supabase's Data API. A direct PostgreSQL connection is another approach to learn later; we do not need to learn both at once.

Create environment files only when the corresponding lesson needs them:

| File/value | Use |
| --- | --- |
| `api/.env` | Backend configuration; ignored by Git. |
| `api/.env.example` | Variable names with placeholders; safe to share. |
| `SUPABASE_URL` | Identifies the Supabase project. |
| `SUPABASE_PUBLISHABLE_KEY` | Public client key; access still depends on grants and RLS. |
| `SUPABASE_SECRET_KEY` | Privileged backend key, only when a backend operation needs it. |
| `web/.env.local` | Frontend/server configuration when Next.js is connected later. |

Go does not automatically load `.env` files. We will explicitly configure environment variables or a loader and read them with `os.Getenv`. Never put a secret in a `NEXT_PUBLIC_` variable, a source file or a screenshot.

[Database grants and RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) work together: grants allow an operation on a table; policies decide which rows it can affect. Enable RLS on exposed tables and define intentional permissions. A signed-in user is not automatically an administrator.

For login, reuse your retained Auth user. We will add admin membership explicitly and verify access on every protected Go request. A hidden page or a browser flag is not an access-control rule.

## Connecting Next.js later

First prove each API endpoint works from the terminal. Then replace one mock action in the dashboard with an HTTP request.

We may use a small Next.js route to forward browser requests to Go. This keeps browser requests on the website's origin. Go remains responsible for the backend logic and permission checks. Direct browser-to-Go requests are another option, but need appropriate CORS configuration for the website's origin.

Keep both development processes running: Next.js on port 3000 and Go on 8080. Different ports identify different local services.

## Testing and debugging habit

```powershell
go fmt ./...
go test ./...
go vet ./...
```

Formatting cleans up code layout; tests check behaviour; vet spots suspicious patterns. A `no test files` result does not mean the behaviour was tested. We will add meaningful `_test.go` files as logic appears.

Test valid input, invalid input, unauthorised access, missing data and database failures. For matching, test that `0` is a valid score and a missing score stays unknown.

Use `log.Printf` to inspect program flow without logging passwords, keys, tokens or private feedback. For harder problems, place a VS Code breakpoint and inspect the handler's variables with the Go debugger.

| Symptom | First check |
| --- | --- |
| `go` not recognised | Go installation, PATH and whether VS Code was reopened. |
| Connection refused | Is the API running, and is the port correct? |
| Address already in use | Another program is listening on that port. |
| `404` | Exact URL and HTTP method. |
| `400` | Input shape and validation. |
| `401` / `403` | Session validity / permissions. |
| Empty Supabase result | Data exists, grants permit access, and RLS allows the rows. |
| Browser CORS error | Request origin and the API's CORS configuration. |

## Final structure, when it is needed

```text
commi_project/
  web/                    Next.js frontend, its own Git repository
  api/                    Go backend, its own Git repository
    cmd/api/main.go       Starts the server
    internal/            Handlers, data access and business logic
    supabase/migrations/ Database changes introduced in later lessons
    .env                  Private local values
    .env.example          Safe placeholders
    go.mod                Module and dependency information
    go.sum                Dependency checksums, once external dependencies need them
    README.md             Run and test instructions
```

Add folders when there is code to put in them. Do not copy the archived finished backend into this fresh project; it is a recovery reference, not the learning exercise.

Before deployment, build the API, configure host environment variables, set the correct listen address/port, connect Vercel to the deployed API, and test again. We will cover exact hosting choices and costs at that stage. Commit and push only when you decide the milestone is ready.
