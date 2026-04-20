# Integration Test Vis (MERN)

A MERN monorepo for ingesting and visualizing integration-test runs.

- **Backend** — TypeScript + Express + Mongoose (MongoDB). JWT-authenticated API (httpOnly cookie or `Authorization: Bearer`). Signup → admin approval → access. Stores one document per `run_id`, exposes read/aggregate endpoints for the dashboard, and records every login attempt. Hardened with `helmet`, per-route `express-rate-limit`, structured `pino` logs, bcrypt (cost 12) password hashing, strict input validation, SameSite=Strict Secure httpOnly cookies, and admin-bootstrap from env vars.
- **Frontend** — Vite + React + TypeScript + Tailwind + Zustand + Recharts + sonner. Login / signup / pending flow, dashboard with three charts + filterable runs table + run-detail page, and an admin tab for approving/rejecting/deleting users and reviewing login activity.

In production the backend serves the built frontend as static files + SPA fallback, so the whole app runs on one URL.

## Layout

```
.
├── backend/            # Express API + Mongoose models
├── frontend/           # Vite + React dashboard
├── example.json        # Sample ingest payload
├── .env.example
└── package.json        # Root build / start scripts
```

## Prerequisites

- Node.js 20+
- A MongoDB connection string (MongoDB Atlas, local `mongod`, or any compatible provider)

## Environment

Copy `.env.example` to `.env` at the repo root and fill in:

```bash
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/integration_test_vis
JWT_SECRET=<long random string, 32+ chars>   # required in production
ADMIN_EMAIL=you@example.com                   # initial admin seed
ADMIN_PASSWORD=<12+ chars>                    # initial admin seed
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173              # used for dev-time CORS
RUN_RETENTION_DAYS=90
```

**Admin bootstrap.** On startup, if no admin exists in the database, the server seeds one from `ADMIN_EMAIL` + `ADMIN_PASSWORD`. If an admin already exists, those env vars are ignored (changing the admin's password through env is not supported — do it via the admin UI once we add a change-password flow, or directly in Mongo). To rotate: delete the admin doc and redeploy.

**JWT secret.** Must be at least 32 chars in production (enforced at startup). Rotating it logs everyone out.

### Retention

Runs older than `RUN_RETENTION_DAYS` are **auto-deleted by MongoDB** via a TTL index on `startedAt`. Default is 90 days. Set to `0` to keep data forever. The index is applied/updated on every startup via `syncIndexes()`, so changing this env var and redeploying is all it takes — MongoDB's background TTL monitor runs roughly every 60 seconds and sweeps expired docs. Note that expiry is based on `startedAt` (when the test run started), not when it was ingested.

## Development

In one shell:

```bash
npm install --prefix backend
npm run dev --prefix backend
```

In another shell:

```bash
npm install --prefix frontend
npm run dev --prefix frontend
```

- Backend listens on `http://localhost:4000`.
- Frontend dev server listens on `http://localhost:5173` and proxies `/api/*` to the backend.
- The dashboard auto-refreshes every 15 seconds.

## Posting test results

All data routes now require an **approved user session** (JWT). For a CI test runner:

1. Create an account via the signup page (or `POST /api/auth/signup`).
2. Log in as admin and approve that account.
3. From the runner, log in with `curl --cookie-jar` and reuse the cookie on subsequent calls:

```bash
curl -c cookies.txt -X POST https://<app>/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ci@example.com","password":"..."}'

curl -b cookies.txt -X POST https://<app>/api/results \
  -H "Content-Type: application/json" \
  --data-binary @example.json
```

Alternatively, if your runner prefers a bearer token, extract the JWT from the `Set-Cookie` header of the login response and send it as `Authorization: Bearer <token>` — both work.

Records are grouped by `run_id` and upserted; the same run can be pushed incrementally.

Limits: max 10,000 items per request, 10 MB body, 500 000 chars per `stdout`/`error`, 240 ingest requests/min per IP.

## API

| Method | Path                          | Auth                 | Description                                                   |
| ------ | ----------------------------- | -------------------- | ------------------------------------------------------------- |
| GET    | `/api/health`                 | —                    | Health probe                                                  |
| POST   | `/api/auth/signup`            | —                    | Create a pending account                                      |
| POST   | `/api/auth/login`             | —                    | Log in; sets httpOnly cookie                                  |
| POST   | `/api/auth/logout`            | —                    | Clears the auth cookie                                        |
| GET    | `/api/auth/me`                | session              | Returns the current user                                      |
| POST   | `/api/results`                | approved user        | Ingest a batch of step objects                                |
| GET    | `/api/runs`                   | approved user        | Paginated run summaries                                       |
| GET    | `/api/runs/:runId`            | approved user        | Full run with all steps                                       |
| GET    | `/api/stats`                  | approved user        | Aggregations for the dashboard                                |
| GET    | `/api/admin/users`            | admin                | List all users                                                |
| PATCH  | `/api/admin/users/:id`        | admin                | Set user status to `approved` or `rejected`                   |
| DELETE | `/api/admin/users/:id`        | admin                | Delete a user (not self, not last admin)                      |
| GET    | `/api/admin/login-events`     | admin                | Recent login attempts                                         |

Read endpoints are rate-limited at 300 req/min per IP. Login is capped at 10/min, signup at 5/min per IP.

## Testing

```bash
npm test --prefix backend
```

Uses `vitest` + `mongodb-memory-server` to spin up a disposable Mongo for each run. Covers ingest validation, upsert/merge semantics, and every HTTP route.

## Production build

```bash
npm run build    # installs backend+frontend, builds frontend, compiles backend
npm start        # node backend/dist/index.js, serves frontend/dist
```

## Deploy to Render

- **Build command**: `npm run build`
- **Start command**: `npm start`
- **Health check path**: `/api/health`
- **Environment variables**:
  - `NODE_ENV=production`
  - `MONGODB_URI` (e.g. MongoDB Atlas)
  - `JWT_SECRET` (32+ chars; generate with `openssl rand -base64 48`)
  - `ADMIN_EMAIL` (seed admin on first boot)
  - `ADMIN_PASSWORD` (12+ chars)
  - `RUN_RETENTION_DAYS` (optional, defaults to 90)
  - Render injects `PORT` automatically. `CLIENT_URL` is not needed in production.
- Single web service — the backend serves the built frontend from `frontend/dist` with SPA fallback, so API and UI share one URL.
- On first boot the server seeds an admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. After that, change the admin password only through the DB until a change-password flow exists.
