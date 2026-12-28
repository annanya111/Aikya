# Aikya — Production Deployment Guide (Phase 7B)

**Target Scope:** Private testing deployment (NOT public launch)  
**Budget:** Free tiers only (no paid plans, add-ons, or paid TURN services activated)  
**Status:** Preparation complete — **nothing deployed or pushed yet**

> **Zero Secrets Policy:** Never commit `.env`, `server/.env`, or `client/.env`. Enter secrets exclusively in the Render and Vercel dashboards. Never place `SUPABASE_SECRET_KEY` (or any legacy `service_role` key) in a `VITE_*` variable.

---

## 1. Architecture Overview (Monorepo Deployment)

Aikya is an npm workspaces monorepo (`shared`, `server`, `client`). Both `server` and `client` import `@aikya/shared`, which compiles to `shared/dist/index.js`.

- **Vercel (Frontend):** Static Vite SPA (`client/dist`) with SPA fallback rewrite via root [`vercel.json`](file:///d:/aikya/vercel.json) so deep links (`/room/:roomId`, `/room/:roomId/live`, `/post-call/:roomId`, `/reset-password`, `/dashboard`, `/spaces/:spaceId`) resolve properly on refresh and direct open.
- **Render Web Service (Backend):** Persistent Node.js + Express + Socket.IO WebSocket server listening on `0.0.0.0:$PORT`. **Do not deploy the backend to serverless platforms** — active rooms, waiting queues, presenter locks, and server-authoritative game sessions live in memory inside one persistent process.
- **Supabase (Database & Auth):** Existing project hosting the 15-table PostgreSQL schema with Row-Level Security (3 migrations already applied) and optional user authentication.

---

## 2. Exact Render Web Service Configuration (Backend)

| Setting | Exact Value | Notes |
| :--- | :--- | :--- |
| **Service Type** | **Web Service** | Persistent HTTP + WebSocket (NOT Static Site / Background Worker / Cron) |
| **Runtime** | `Node` | `package.json` specifies `>=20.0.0`; recommended: pin **`NODE_VERSION=22`** (LTS) |
| **Root Directory** | *(leave blank / repo root `.`)* | **Critical:** Required so `npm ci` resolves npm workspaces and `@aikya/shared` |
| **Build Command** | `npm ci --include=dev && npm --workspace=shared run build && npm --workspace=server run build` | Builds `@aikya/shared` first, then compiles `server/dist` (`--include=dev` guarantees `typescript` is installed even when `NODE_ENV=production`) |
| **Start Command** | `npm --workspace=server run start` | Executes `node dist/index.js` inside `server/` with workspace symlinks |
| **Health Check Path** | `/api/health` | Returns `200` JSON `{ status: "ok", service: "aikya-signaling", persistence: "supabase" \| "unconfigured", timestamp }` |
| **Auto-Deploy** | Manual (recommended for private testing) | Avoid unintended restarts wiping active in-memory rooms |
| **Instance Plan** | **Free** | **Limitation:** Spins down after ~15 min inactivity; first request can take 30–60s+ to wake up. Server restarts drop active in-memory rooms & games. |

### Backend Lifecycle Verification
- Binds explicitly to `0.0.0.0` and platform `PORT` in [`server/src/index.ts`](file:///d:/aikya/server/src/index.ts).
- Loads `server/.env` **only if the file exists** (absent on Render, so Render's dashboard `process.env` is used directly without overwriting).
- Handles `SIGINT` and `SIGTERM` gracefully: stops cleanup timer, closes Socket.IO, closes HTTP server, and forces exit after 10s if keep-alive sockets linger.
- Socket.IO supports WebSocket transport with polling fallback (`transports: ['websocket', 'polling']`), `pingInterval: 25_000`, `pingTimeout: 20_000`, and `maxHttpBufferSize: 256 KB`.

---

## 3. Exact Vercel Configuration (Frontend)

Root [`vercel.json`](file:///d:/aikya/vercel.json) pre-configures these settings:

| Setting | Exact Value | Notes |
| :--- | :--- | :--- |
| **Framework Preset** | `Vite` | Matches `client/vite.config.ts` |
| **Root Directory** | *(leave blank / repo root `.`)* | **Critical:** Required so `@aikya/shared` builds cleanly |
| **Install Command** | `npm ci` | Uses root `package-lock.json` |
| **Build Command** | `npm --workspace=shared run build && npm --workspace=client run build` | Builds `@aikya/shared` before `client/dist` (`tsc --noEmit && vite build`) |
| **Output Directory** | `client/dist` | Static assets, `public/brand/*`, and `public/sync-test.html` |
| **SPA Fallback Rewrite** | `/(.*)` → `/index.html` | Configured in [`vercel.json`](file:///d:/aikya/vercel.json) (Vercel serves real static files first, then falls back to `index.html`) |
| **Plan** | **Hobby (Free)** | Non-commercial private testing only |

> **Important:** `VITE_API_BASE_URL` and `VITE_SOCKET_URL` are baked in at **build time** by Vite. After changing any `VITE_*` variable in Vercel, trigger a **redeploy**.

---

## 4. Environment Variable Checklist (Names Only — Zero Secret Values)

### A. Render Web Service (Backend)

| Variable Name | Classification | Recommended Value / Guidance |
| :--- | :--- | :--- |
| `NODE_ENV` | Backend non-secret | `production` |
| `NODE_VERSION` | Backend non-secret | `22` *(recommended LTS)* |
| `PORT` | Backend non-secret | *(Provided automatically by Render — do not hardcode unless required)* |
| `CLIENT_ORIGIN` | Backend non-secret | Exact Vercel origin(s), comma-separated, **no trailing slash**, e.g. `https://<your-app>.vercel.app` *(no `localhost` in production)* |
| `TRUST_PROXY_HOPS` | Backend non-secret | `1` *(Render sits behind 1 reverse proxy; bounded `0–5` in `env.ts` so spoofed headers aren't trusted)* |
| `ROOM_TTL_MS` | Backend non-secret | `14400000` *(4 hours)* |
| `RATE_LIMIT_WINDOW_MS` | Backend non-secret | `60000` *(1 minute)* |
| `RATE_LIMIT_MAX_REQUESTS` | Backend non-secret | `60` *(adjust only if testing hits limits)* |
| `ENABLE_ADULT_DECK` | Backend non-secret | **`false`** *(keep disabled — self-declared consent is not verified age assurance)* |
| `SUPABASE_URL` | Backend non-secret | Existing Supabase Project URL (`https://<project-ref>.supabase.co`) |
| `SUPABASE_SECRET_KEY` | **Backend secret** | Server-only Supabase secret key *(never expose in Vercel or `VITE_*`)* |

### B. Vercel (Frontend — All Public / Browser-Visible)

| Variable Name | Classification | Recommended Value / Guidance |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Public frontend | Exact Render URL, **no trailing slash**, e.g. `https://<your-api>.onrender.com` *(must NOT be empty when backend is on Render)* |
| `VITE_SOCKET_URL` | Public frontend | Exact Render URL, **no trailing slash**, e.g. `https://<your-api>.onrender.com` |
| `VITE_SUPABASE_URL` | Public frontend | Existing Supabase Project URL (`https://<project-ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public frontend | Supabase publishable / `anon` key **ONLY** (RLS-enforced) |
| `VITE_STUN_URLS` | Public frontend | `stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302` |
| `VITE_TURN_URL` | Public frontend | *(Leave blank for free STUN-only private testing)* |
| `VITE_TURN_USERNAME` | Public frontend | *(Leave blank)* |
| `VITE_TURN_CREDENTIAL` | Public frontend | *(Leave blank — do not put paid/long-lived TURN credentials in frontend)* |
| `VITE_ENABLE_EXPERIMENTAL_PLAYOUT_DELAY` | Public frontend | `false` *(currently unused placeholder in `.env.example`)* |

### C. Supabase Dashboard (Manual Settings — Do NOT Edit Yet)

No new SQL migrations are needed. Existing 3 migrations are already applied. Before testing Auth on the deployed Vercel domain, configure in **Supabase Dashboard → Authentication → URL Configuration**:

1. **Site URL:** `https://<your-app>.vercel.app`
2. **Redirect URLs** (add all):
   - `https://<your-app>.vercel.app/dashboard` *(signup confirmation target in [`AuthProvider.tsx`](file:///d:/aikya/client/src/providers/AuthProvider.tsx#L160))*
   - `https://<your-app>.vercel.app/reset-password` *(password reset target in [`AuthProvider.tsx`](file:///d:/aikya/client/src/providers/AuthProvider.tsx#L182))*
   - *(Optional for local dev retention:)* keep `http://localhost:5173/dashboard` and `http://localhost:5173/reset-password`

> **Email Limitation (Honest Notice):** Supabase's built-in SMTP sender on the Free tier has very strict rate limits (~2–3 emails/hour) and restricted delivery reliability. Do **not** assume external email verification or password reset works until manually tested with a real inbox. For broader testing later, configure a free-tier custom SMTP provider inside Supabase Auth settings. Also note Free-tier Supabase projects pause after ~7 days of inactivity and have no automated PITR backups.

---

## 5. CORS, WebSockets, Auth & STUN/TURN Audit

- **HTTP CORS ([`server/src/app.ts`](file:///d:/aikya/server/src/app.ts#L68-L79)):** Strict allowlist matching `config.allowedOrigins` (`credentials: false`). Requests without an `Origin` header (such as Render `/api/health` checks or `curl`) are permitted.
- **Socket.IO CORS ([`server/src/app.ts`](file:///d:/aikya/server/src/app.ts#L101-L109)):** Strict allowlist matching `config.allowedOrigins` with `methods: ['GET', 'POST']`. No wildcard `*`.
- **Auth Transport:** Uses Supabase browser session stored client-side (`persistSession: true`) and sends `Authorization: Bearer <token>` on `/api/account/*` plus `auth: { accessToken }` on Socket.IO handshake. No cross-site cookies required (`credentials: false` is safe and correct).
- **Hardcoded URLs Check:** Zero `localhost` URLs remain in `client/src`. Only the dev default in `server/src/config/env.ts` exists, which is overridden by `CLIENT_ORIGIN` on Render.
- **STUN-Only Limitation (Honest Notice):** Default configuration uses public Google STUN servers (`stun:stun.l.google.com:19302`, `stun:stun1.l.google.com:19302`) with no uptime SLA. Calls between home Wi-Fi networks generally work, while users behind strict symmetric NATs, campus firewalls, or some carrier-grade mobile networks (~15–25% of pairs) **may fail to establish media** without a TURN relay. No paid TURN service has been enabled.

---

## 6. Security-Sensitive Production Settings Review

- `TRUST_PROXY_HOPS`: Set to **`1`** on Render so `express-rate-limit` keys off the real client IP rather than Render's proxy IP (never set blind `true`).
- `CLIENT_ORIGIN`: Set strictly to exact HTTPS Vercel origin(s), no trailing slash, no `localhost`.
- `ENABLE_ADULT_DECK`: Keep **`false`** (server-enforced; `Spicy 18+` hidden and rejected).
- `helmet()`: Enabled on Express; `x-powered-by` disabled; JSON body capped at `32kb`; Socket.IO buffer capped at `256 KB`.
- Room expiry & rate limits: 4-hour TTL, cleanup every 10s, `express-rate-limit` mounted once on `/api`, per-event `SocketRateLimiter` with disconnect cleanup.
- Logging: [`server/src/utils/logger.ts`](file:///d:/aikya/server/src/utils/logger.ts) omits raw media, chat contents, full SDP bodies, and secret tokens.
- Secrets: `.gitignore` excludes `.env`, `.env.local`, `.env.*.local` (note: verify nested `server/.env` and `client/.env` are ignored before first commit — see Blockers below!).

---

## 7. Recommended Deployment Order (When Approved)

1. **Pre-flight Git hygiene:** Confirm `server/.env`, `client/.env`, and `.env` are all ignored (`git check-ignore -v .env server/.env client/.env`), initialize Git repo, push to a **private** GitHub repo.
2. **Deploy Backend on Render:** Create Web Service using Section 2 & Section 4A (use a temporary placeholder `CLIENT_ORIGIN` if Vercel URL isn't created yet). Verify `GET https://<render-url>/api/health` returns `status: "ok"` and `persistence: "supabase"`.
3. **Deploy Frontend on Vercel:** Import repo using Section 3 & Section 4B, setting `VITE_API_BASE_URL` and `VITE_SOCKET_URL` to the exact Render HTTPS URL.
4. **Close the CORS Loop:** Update `CLIENT_ORIGIN` on Render to the exact Vercel HTTPS URL (no trailing slash) and trigger a manual redeploy/restart on Render.
5. **Update Supabase Redirect URLs:** Configure Site URL + Redirect URLs per Section 4C.
6. **Verify Live Private Deployment:**
   - Open `https://<vercel-url>` — landing loads cleanly, zero console/CORS errors.
   - Check `GET https://<render-url>/api/health` and `GET https://<render-url>/api/persistence/status` (`configured: true, mode: "supabase"`).
   - Refresh `/create`, `/join`, `/dashboard`, and a direct `/room/<id>` link on Vercel — confirm no 404 (SPA rewrite working).
   - Verify WebSocket connects (`wss://<render-url>/socket.io/?EIO=4&transport=websocket` succeeds in DevTools Network tab).
   - Run 2-device private call, screen share, game invite, room lock, waiting room, and chat.
   - Run real-inbox signup/email confirmation/password reset test before relying on accounts.
   - Confirm `Spicy 18+` deck is hidden/disabled.

---

## 8. Pre-Deployment Blockers & Risks

1. **No Git repository yet:** `D:\aikya\.git` does not exist. Render and Vercel require connecting a GitHub repository (private repo recommended for initial testing).
2. **`.gitignore` nested `.env` verification:** Root `.gitignore` has `.env` (which matches nested `.env` in Git), **verify** with `git check-ignore` after `git init` and before any `git add .` so `server/.env` and `client/.env` can never be staged.
3. **Manual WebRTC & Email QA pending:** [`PHASE5C_MANUAL_TEST_PLAN.md`](file:///d:/aikya/docs/testing/PHASE5C_MANUAL_TEST_PLAN.md) (real 2-device calls, tab audio, A/V sync baseline, real-inbox email confirmation/reset) has not been executed yet.
4. **Render Free-tier sleep / cold start & ephemeral memory:** First hit after ~15 min idle takes 30–60s; restarts clear live rooms and active games.
5. **STUN-only NAT limitation:** Calls across strict symmetric NATs or restricted corporate/mobile networks may fail without a TURN relay.
6. **Supabase Free-tier SMTP & pausing:** Low email quota (~2–3/hr) and 7-day inactivity pause.
