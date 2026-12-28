# Aikya — Database Architecture & Persistence Guide (Phase 4.5)

> **Status:** Schema, migrations, RLS policies, `SECURITY DEFINER` hardening, typed server/client integration, and mocked integration tests are complete. **No live Supabase project is connected yet.** Do **not** treat this as live-verified until the product owner provisions a free-tier Supabase project, runs the three migrations, and passes live Auth/RLS checks.

---

## 1. Hybrid Three-Layer Storage Architecture

Aikya preserves strict separation between latency-sensitive real-time media/state and persistent account data:

| Layer | Technology | What Lives Here | What NEVER Lives Here |
| --- | --- | --- | --- |
| **Layer 1 — Ephemeral Memory** | Node.js `InMemoryRoomStore` + `GameSessionManager` | Active rooms, sockets, presence, reconnect tokens (SHA-256 hashed), live game state, dice rolls, arcade physics ticks, temporary game invites | Long-term history, user passwords |
| **Layer 2 — Persistent Relational DB** | Supabase PostgreSQL + Auth (optional) | Registered profiles, preferences, friendships, Our Space (max 2 members), shared notes (versioned), bucket list, game catalogue, completed eligible match results, favourite games | Video/audio calls, screen shares, live WebRTC `getStats()`, Truth or Dare answers or intimate disclosures, raw reconnect tokens |
| **Layer 3 — Real-Time Media** | Native WebRTC (DTLS-SRTP) | Camera, microphone, shared-screen video, shared multimedia audio | Stored recordings (zero recording policy) |

Guest access remains **100% frictionless**: when Supabase environment variables are absent, both backend and frontend gracefully enter unconfigured guest-first mode (`GET /api/persistence/status` returns `{ configured: false, mode: "unconfigured" }`, and `/api/account/*` returns HTTP `503`).

---

## 2. Entity-Relationship Diagram (15 Normalized Tables)

```mermaid
erDiagram
    AUTH_USERS ||--|| profiles : "id (CASCADE)"
    profiles ||--o| user_preferences : "user_id (CASCADE)"
    profiles ||--o{ rooms : "created_by (SET NULL)"
    profiles ||--o{ friendships : "requester_id / recipient_id (CASCADE)"
    profiles ||--o{ favourite_games : "user_id (CASCADE)"
    games ||--o{ favourite_games : "game_id (CASCADE)"
    profiles ||--o{ shared_spaces : "created_by (SET NULL)"
    shared_spaces ||--o{ shared_space_members : "shared_space_id (CASCADE)"
    profiles ||--o{ shared_space_members : "user_id (CASCADE)"
    shared_spaces ||--o{ shared_space_invitations : "shared_space_id (CASCADE)"
    shared_spaces ||--o{ shared_notes : "shared_space_id (CASCADE)"
    shared_spaces ||--o{ bucket_list_items : "shared_space_id (CASCADE)"
    games ||--o{ game_sessions : "game_id (RESTRICT)"
    rooms ||--o{ game_sessions : "room_id (SET NULL)"
    shared_spaces ||--o{ game_sessions : "shared_space_id (SET NULL)"
    game_sessions ||--o{ game_participants : "game_session_id (CASCADE)"
    profiles ||--o{ game_participants : "user_id (SET NULL for guests)"
    game_sessions ||--o| game_results : "game_session_id (UNIQUE CASCADE)"
    game_participants ||--o{ game_results : "winner_participant_id (SET NULL)"
```

---

## 3. Migrations, Ordering & Rollback Strategy

All migrations live under [`supabase/migrations/`](file:///d:/aikya/supabase/migrations/) and must be applied strictly in numeric order:

1. `20261221000001_initial_schema.sql` — Extension `pgcrypto`, 15 tables, UUID PKs, UTC `timestamptz`, foreign keys (incl. nullable `shared_spaces.created_by ON DELETE SET NULL` so account deletion succeeds cleanly), CHECK constraints, unordered-pair unique index on `friendships`, partial unique index on pending `shared_space_invitations`, unique `external_session_ref` on `game_sessions`, unique `game_results(game_session_id)`, `shared_notes.version`, and camelCase `notification_preferences` default (`{"invites": true, "friendRequests": true}`).
2. `20261221000002_rls_and_functions.sql` — Trigger helpers (`set_updated_at`, `enforce_friendship_transition`, `handle_new_user`), RLS helper predicates (`is_shared_space_member`, `is_game_session_participant`), all with `set search_path = ''` and explicit `REVOKE`/`GRANT` permissions, plus deny-by-default RLS on all 15 tables using `(select auth.uid())` InitPlan caching and `WITH CHECK` clauses on every `UPDATE`.
3. `20261221000003_seed_games_dev.sql` — Idempotent `ON CONFLICT (slug) DO UPDATE` dev seed for all 28 `PlayableGameId` catalogue entries (verified exact slug match against `shared/src/schemas.ts`, including `rps`; contains no personal data and no adult prompts).

**Rollback:** On a brand-new empty dev/staging database, you may drop tables inside a single transaction in reverse dependency order only after verifying there is no data to keep. Never run destructive resets against a production database — use forward-only compensating migrations instead.

---

## 4. Functions & `search_path` / Execute Permission Hardening

| Function | Volatility / Mode | `search_path` | Execute Grants | Purpose |
| --- | --- | --- | --- | --- |
| `public.set_updated_at()` | Trigger (`SECURITY INVOKER`) | `''` | Revoked from `public, anon, authenticated` | Maintains UTC `updated_at` |
| `public.enforce_friendship_transition()` | Trigger (`SECURITY INVOKER`) | `''` | Revoked from `public, anon, authenticated` | Blocks swapping `requester_id`/`recipient_id`, self-accepting outgoing requests, or reverting resolved statuses |
| `public.handle_new_user()` | Trigger (`SECURITY DEFINER`) | `''` | Revoked from `public, anon, authenticated` | Auto-provisions `profiles` (honoring valid requested `username` with fallback suffix) and `user_preferences` on `auth.users` insert |
| `public.is_shared_space_member(uuid)` | `STABLE` (`SECURITY DEFINER`) | `''` | Revoked from `public, anon`; **granted to `authenticated`** | Active membership check without RLS recursion |
| `public.is_game_session_participant(uuid)` | `STABLE` (`SECURITY DEFINER`) | `''` | Revoked from `public, anon`; **granted to `authenticated`** | Game participation check preventing Postgres `42P17` RLS recursion |

---

## 5. Row Level Security (RLS) Matrix

| Table | `anon` | `authenticated` | `service_role` (server-only) |
| --- | --- | --- | --- |
| `profiles` | None | `SELECT` public profile columns (`id, username, display_name, avatar_url, bio` — **no email/phone/password**); `UPDATE` own row only | Full |
| `user_preferences` | None | `SELECT`/`INSERT`/`UPDATE`/`DELETE` own row only | Full |
| `rooms` | None | `SELECT` own `created_by` metadata only (writes server-only) | Full |
| `games` | `SELECT` where `availability_status = 'available'` | `SELECT` where `availability_status = 'available'` | Full |
| `game_sessions` | None | `SELECT` via `is_game_session_participant(id)` or active `shared_space_id` member (writes server-only) | Full |
| `game_participants` | None | `SELECT` own row or via `is_game_session_participant(game_session_id)` (writes server-only) | Full |
| `game_results` | None | `SELECT` via `is_game_session_participant(game_session_id)` (writes server-only) | Full |
| `favourite_games` | None | `SELECT`/`INSERT`/`DELETE` own rows only | Full |
| `friendships` | None | `SELECT`/`DELETE` involving self; `INSERT` pending with `requester_id = auth.uid()`; `UPDATE` guarded by `WITH CHECK` + `trg_friendships_guard` | Full |
| `shared_spaces` | None | `SELECT`/`UPDATE` active members only (`WITH CHECK` enforced; direct client `INSERT`/`DELETE` denied) | Full |
| `shared_space_members` | None | `SELECT` active members or own row (direct client writes denied to enforce 2-member cap) | Full |
| `shared_space_invitations` | None | `SELECT` sender or recipient only (direct client writes denied) | Full |
| `shared_notes` | None | `SELECT`/`INSERT`/`UPDATE`/`DELETE` active members only (`WITH CHECK` prevents cross-space moves) | Full |
| `bucket_list_items` | None | `SELECT`/`INSERT`/`UPDATE`/`DELETE` active members only (`WITH CHECK` prevents cross-space moves) | Full |
| `question_cards` | `SELECT` where `is_active = true` AND `age_classification = 'all'` | `SELECT` where `is_active = true` AND `age_classification = 'all'` | Full |

> **Critical:** Adult (`18+`) prompts are blocked from `anon`/`authenticated` queries and remain gated in-memory pending formal age-assurance requirements before any public release.  
> **Note on `profiles.bio`:** `profiles_read_auth` permits any authenticated user to read `profiles` rows directly via PostgREST. Only non-sensitive columns exist on `profiles` (no email, phone, IP, or auth tokens), and the Express search endpoint only selects `id, username, display_name, avatar_url`.

---

## 6. Free-Tier Supabase Setup Instructions (Product Owner)

> **Never paste secret keys into chat, source code, screenshots, or Git.** Place them only inside your git-ignored local `.env` files (or hosting provider secret dashboards during deployment).

1. Create a free account & project at [supabase.com](https://supabase.com/) (no billing card required for the free tier). Choose a region geographically close to your users.
2. In **Project Settings → API** (or **Connect / API Keys** in the updated dashboard):
   - Copy **Project URL** (`https://<project-ref>.supabase.co`)
   - Copy **Publishable key** (or legacy `anon` public key) — safe for browser use
   - Copy **Secret key** (or legacy `service_role` key) — **SERVER-ONLY**; bypasses RLS
3. Create local env files (already excluded by [`.gitignore`](file:///d:/aikya/.gitignore)) from [`.env.example`](file:///d:/aikya/.env.example):
   - **`d:\aikya\server\.env`**
     ```env
     NODE_ENV=development
     PORT=3001
     CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
     SUPABASE_URL=https://<your-project-ref>.supabase.co
     SUPABASE_SECRET_KEY=<your-server-only-secret-or-service-role-key>
     ```
   - **`d:\aikya\client\.env`**
     ```env
     VITE_API_BASE_URL=http://localhost:3001
     VITE_SOCKET_URL=http://localhost:3001
     VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
     VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
     ```
   *(Never add `SUPABASE_SECRET_KEY` to `client/.env` or give it a `VITE_` prefix.)*
4. In **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:5173`
   - **Redirect URLs:**
     - `http://localhost:5173/dashboard`
     - `http://localhost:5173/reset-password`
   - Keep **Confirm email** enabled for real accounts (note free-tier SMTP rate limits).
5. **Apply the three migrations safely** (use the **SQL Editor** — no remote CLI reset needed):
   - Run `supabase/migrations/20261221000001_initial_schema.sql` first → verify **Success. No rows returned**
   - Run `supabase/migrations/20261221000002_rls_and_functions.sql` second → verify **Success**
   - Run `supabase/migrations/20261221000003_seed_games_dev.sql` third → verify `games` table has **28 rows**
   - *(Alternatively, if you install Supabase CLI later: `supabase link --project-ref <ref>` then `supabase db push --dry-run` to preview, and `supabase db push` only after inspecting the plan. Never run `supabase db reset --linked` on a shared/remote database.)*
6. Restart the backend and frontend dev servers and verify:
   - `GET http://localhost:3001/api/persistence/status` returns `{ "configured": true, "mode": "supabase" }`
   - Quick read-only smoke query in SQL Editor: confirm all 15 tables have `rowsecurity = true` in `pg_tables`.

---

## 7. Supabase Free-Tier Limitations

- **Project pausing:** Free projects pause after 7 days of inactivity and require manual resume.
- **Database size / egress:** 500 MB database, limited monthly egress and auth MAUs (verify current Supabase pricing page before public launch).
- **Backups:** No automated Point-in-Time Recovery on the free tier.
- **Email rate limits:** Built-in SMTP is rate-limited for development (configure custom SMTP before public launch).

---

## 8. Mocked vs. Live Database Testing Status

| Test Category | Current Status | Notes |
| --- | --- | --- |
| Schema, FKs, indexes, `search_path` & RLS static audit | **Audited & hardened** | Fixed `42P17` recursion, `shared_spaces.created_by` delete blocker, missing `WITH CHECK`s, `REVOKE`/`GRANT`, JSON key mismatch, pending invite unique index |
| Server API + Auth + Our Space + Idempotency | **Mocked tests passing** ([persistence.test.ts](file:///d:/aikya/server/tests/persistence.test.ts)) | Uses `InMemoryPersistenceRepository` + fake token verifier |
| Live Supabase PostgreSQL connection | **Not yet tested** | Awaiting product owner free-tier project credentials |
| Live Supabase Auth (email signup/reset/verify) | **Not yet tested** | Deferred until credentials are configured |
| Live RLS cross-user enforcement against Postgres | **Not yet tested** | Deferred until migrations are applied |
