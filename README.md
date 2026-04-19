# Integration Test Vis (MERN)

A MERN monorepo for ingesting and visualizing integration-test runs.

- **Backend** — TypeScript + Express + Mongoose (MongoDB). Ingests batches of step results via an `x-api-key` protected endpoint, stores one document per `run_id`, and exposes read/aggregate endpoints for the dashboard. Hardened with `helmet`, per-route `express-rate-limit`, structured `pino` logs, input validation, and timing-safe API-key comparison.
- **Frontend** — Vite + React + TypeScript + Tailwind + Zustand + Recharts + sonner. Dashboard with three charts + filterable runs table + run-detail page with per-chip grouping and collapsible `stdout` / `error` panes.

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
INGEST_API_KEY=<long random string>    # required, protects POST /api/results
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173       # used for dev-time CORS
```

`INGEST_API_KEY` must be a strong random string (min 24 chars in production, enforced at startup). The server compares it using a constant-time function.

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

Each ingest request is a JSON **array** of step objects matching `example.json`. Records are grouped by `run_id` and upserted; the same run can be pushed incrementally.

```bash
curl -X POST http://localhost:4000/api/results \
  -H "Content-Type: application/json" \
  -H "x-api-key: $INGEST_API_KEY" \
  --data-binary @example.json
```

Response:

```json
{ "runsUpdated": 1, "totalStepsAdded": 9, "results": [ ... ] }
```

Limits: max 10,000 items per request, 10 MB body, 500 000 chars per `stdout`/`error`, 120 ingest requests/min per IP.

## API

| Method | Path                  | Auth          | Description                                                   |
| ------ | --------------------- | ------------- | ------------------------------------------------------------- |
| GET    | `/api/health`         | —             | Health probe                                                  |
| POST   | `/api/results`        | `x-api-key`   | Ingest a batch of step objects                                |
| GET    | `/api/runs`           | —             | Paginated run summaries. Query: `chip`, `status`, `step`, `from`, `to`, `q`, `page`, `limit` |
| GET    | `/api/runs/:runId`    | —             | Full run with all steps (`stdout`/`error` included)           |
| GET    | `/api/stats`          | —             | Runs-over-time, failure rate per chip, avg duration per step  |

Read endpoints are rate-limited at 300 req/min per IP.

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
- **Environment**: `NODE_ENV=production`, `MONGODB_URI`, `INGEST_API_KEY` (Render injects `PORT`).
- Set the service to a single web service. The backend serves the built frontend from `frontend/dist` with SPA fallback.

## Non-goals (v1)

No user auth, no realtime push (dashboard polls + manual refresh), no full-text search across `stdout`, no file uploads.
