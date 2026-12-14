# EV Share

EV Share is a Pakistan-wide peer-to-peer home EV charging network. The frontend is a Next.js App Router application and the API is a FastAPI service backed by PostgreSQL (with an automatic local SQLite fallback).

## Requirements

- Node.js 20.9 or later and npm
- Python 3.10 or later
- A root `.env` file containing:

```dotenv
DATABASE_URL=postgresql://user:password@host:5432/database
JWT_SECRET=replace-with-a-long-random-secret
GROQ_API_KEY=your-groq-api-key
NEXT_PUBLIC_MAPBOX_TOKEN=your-mapbox-public-token
```

The root `.env` is loaded by the backend and its Mapbox public token is read by the Next.js config; it is intentionally not committed. The same Mapbox token can be set in `frontend/.env.local`. `DATABASE_URL` can be a PostgreSQL connection URL; if PostgreSQL cannot be reached at startup, the API logs a warning and uses SQLite. On Vercel, that fallback database is at `/tmp/ev_share.db` and is ephemeral; configure a managed PostgreSQL URL for persistent data. The Groq key is needed for live AI responses; other application features work without it. Without a valid Mapbox token, charger search remains available with a clear map fallback.

## Run the backend

From the project root:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

The API is available at `http://localhost:8000`; interactive docs are at `http://localhost:8000/docs`. On startup it creates the tables, adds the `city` column to older databases when needed, and removes legacy unowned or demo-owned charger listings. Chargers are added only by registered hosts.

## Run the frontend

In another terminal, from the project root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in `frontend/.env.local` for local development; when unset, the frontend uses a relative `/api/...` URL, suitable for the single-domain Vercel deployment.

## Deploy both services on Vercel

Set the Vercel project Root Directory to `frontend/` and use the native Next.js framework. `frontend/vercel.json` rewrites `/api/*`, `/docs`, and `/openapi.json` to the Python Function in `frontend/api/index.py`, includes `backend/**` in its bundle, and leaves Next.js routes and `/_next/*` assets to the native builder. The backend package is copied to `frontend/backend/` beside the function, and `frontend/requirements.txt` supplies the Python dependencies. PostgreSQL URLs are normalized to the installed psycopg driver and default to `sslmode=require` on Vercel. Configure `DATABASE_URL`, `JWT_SECRET`, and `GROQ_API_KEY` in Vercel project settings. Leave `NEXT_PUBLIC_API_URL` unset to use same-origin API requests.

For production builds:

```bash
cd frontend
npm run lint
npm run typecheck
npm run build
```

## Key behavior

- Register as a Customer or Host; passwords are salted and stored as bcrypt hashes, and API sessions use signed JWT bearer tokens.
- Public charger responses contain rounded neighbourhood coordinates and never include street addresses or arrival instructions.
- Charger listings come only from registered host accounts; startup no longer seeds demo chargers and removes legacy unowned/demo-owned listings.
- Host-only listing endpoints expose private charger details to the charger owner. Booking responses disclose those private details only when a booking is accepted.
- Host and customer dashboards poll booking changes every five seconds, with in-app alerts, unread badges, optional OS notifications, and PWA service-worker support.
- The AI assistant uses Groq with the currently available charger inventory as its context. If `GROQ_API_KEY` is missing, the endpoint responds with a clear service-unavailable error.
