# Aikya — Public Release Readiness Matrix (Phase 6D)

**Assessment Date:** 2026-12-22  
**Verdict:** **Development-Complete / Pre-Launch Candidate — NOT YET CLEARED FOR PUBLIC DEPLOYMENT.**  
*(Automated checks, dependency audits, and live Supabase RLS verification pass, but real-device 2-browser WebRTC QA, real-inbox email confirmation, TURN relay planning, final brand logo, and deployment hosting configuration remain open.)*

---

## 1. Feature-by-Feature Release Status

Status Legend: **Automated** = unit/integration verified · **Live Verified** = tested against live Supabase/server · **Manual Pending** = real-device/inbox test not yet run · **Disabled** = safely gated off for public builds

| Feature | Implementation | Automated Tests | Live Backend / DB | Manual Real-Device QA |
| --- | --- | --- | --- | --- |
| Landing, Create Room, Join Room (Guest-first) | Complete | Passed | Verified (`201`/`200`) | Desktop/Mobile checked in browser; full QA pending |
| Pre-Join Lobby (camera, mic meter, devices, locked/waiting states) | Complete | Unit | N/A | **Manual Pending** (`PHASE5C`) |
| 1:1 WebRTC Calling (`Just Talk`, Perfect Negotiation) | Complete | State machines | 2-client Socket.IO relay passed | **Manual Pending** (Chrome↔Edge, desktop↔mobile) |
| Screen Sharing & Shared Audio (`Aikya Cinema`) | Complete | Lock & validation | 2-client presenter lock passed | **Manual Pending** (tab/system audio, DRM behavior) |
| Aikya Sync Engine + Audio Mixer + Diagnostics | Complete | Classifiers, controllers, ducking | N/A | **Manual Pending** (`sync-test.html` A/V offset) |
| Ephemeral In-Room Chat & Participants Drawer | Complete | Relay, isolation, bounds | N/A | **Manual Pending** |
| Host Room Lock & Waiting Room Approval | Complete | Unit + Socket.IO E2E | N/A | **Manual Pending** |
| 28 Multiplayer Games & Together Activities | Complete | Rules, privacy, version, dedupe | 2-client Ludo smoke passed; 28 seeded | **Manual Pending** (2-device play & arcade feel) |
| **`Spicy 18+` Truth or Dare Deck** | **Disabled by default** | Default-off + opt-in/withdraw tested | Hidden by RLS (`age_classification = 'all'`) | Intentionally disabled pending verified age assurance |
| Optional Supabase Auth (signup/login/logout/reset) | Complete | Mocked API suite | Login/JWT/Logout live (57/58) | **Manual Pending** (real-inbox confirmation/reset) |
| Profiles, Preferences Sync & Account Deletion | Complete | Mocked API suite | Live profile + `ON DELETE SET NULL` passed | **Manual Pending** |
| `My People` Friendships & Quick Call | Complete | Mocked + guard tests | Live `trg_friendships_guard` passed | **Manual Pending** |
| `Our Space` (max 2 members, invite picker, notes `409`, bucket list) | Complete | Mocked API suite | Live CRUD + cross-user RLS passed | **Manual Pending** |
| Post-Call Local Feedback Card | Complete | Build/lint/TS | Local-only (zero server writes) | **Manual Pending** |
| Brand Logo | **Placeholder** | N/A | N/A | Owner custom vector logo pending |

---

## 2. Security, Privacy & Abuse Controls

- **Dependency Audit (`npm audit`):** **`0` total vulnerabilities** (`zod@4.6.7` prod, `vitest@5.1.2` dev).
- **Secret Hygiene:** Zero hardcoded secrets in source code; `SUPABASE_SECRET_KEY` strictly server-only; `.env`, `server/.env`, and `client/.env` excluded by `.gitignore`; `logger.ts` never prints tokens, chat messages, or raw SDP.
- **Database RLS:** All 15 tables enforce deny-by-default RLS (`(select auth.uid())`, `set search_path = ''`, revoked trigger `EXECUTE`, `WITH CHECK` on `UPDATE`, `is_game_session_participant` eliminating `42P17` recursion, `trg_friendships_guard` blocking endpoint swaps and self-accepts).
- **Room & Socket Security:** 96-bit CSPRNG room IDs, SHA-256 hashed reconnect & single-use approval tokens (`timingSafeEqual`), 2-participant cap, atomic presenter lock, `TRUST_PROXY_HOPS` (`0–5`), `helmet()`, strict CORS allowlist, `32kb` JSON limit, `256 KB` Socket.IO buffer cap, and per-event `SocketRateLimiter` with disconnect cleanup.
- **Ephemeral Media & Chat Policy:** Zero recordings, zero stored WebRTC stats, zero persisted chat messages, zero stored Truth or Dare answers/disclosures.
- **Account Lifecycle Caveat:** Deleting an account calls `auth.admin.deleteUser()`, cascading profile/preferences/friendships/favourites and preserving partner `Our Space` rows (`ON DELETE SET NULL`). Local post-call feedback stays only in the user's browser `localStorage`.

---

## 3. Age-Restricted Content Status (`Spicy 18+`)

- **Default:** `ENABLE_ADULT_DECK=false` (server-authoritative kill-switch in [`server/src/config/env.ts`](file:///d:/aikya/server/src/config/env.ts)).
- **Server enforcement:** When disabled, `set-adult-consent`, `select-deck('spicy-18')`, and any `pick`/`skip` on `spicy-18` are rejected; `getView()` omits `spicy-18` cards and sets `adultDeckAvailable: false`.
- **Database enforcement:** RLS policy `question_cards_read_safe_only` exposes only `age_classification = 'all'`.
- **Honest legal distinction:** Even if enabled privately for local testing, self-declared checkboxes are **NOT** legally verified age assurance. No claim of legal age-verification compliance is made without a genuine verification provider (excluded under ₹0 constraint).

---

## 4. Known Limitations & Infrastructure Constraints

- **WebRTC NAT / TURN:** Dev mode uses public Google STUN servers only (zero SLA). Symmetric NATs and strict corporate/mobile firewalls may fail to connect without a TURN relay (potential cost or self-hosted coturn VM).
- **Browser Support:** Full tab-audio capture requires desktop Chromium (Chrome/Edge). Firefox and Safari have more limited screen-audio capture. Mobile browsers require **HTTPS** for `getUserMedia()`.
- **Supabase Free Tier:** 7-day inactivity pausing, 500 MB database cap, low built-in SMTP email rate limits (~2–3 emails/hr), and no automated Point-in-Time Recovery (PITR). Configure custom SMTP and backup strategy before scaling.
- **In-Memory Rooms:** Single Node.js server process holds live rooms/games — restarting the server drops active room state and pending waiting queues.
- **Dual Vite Versions (Harmless Dev Note):** `client` pins `vite@6.4.6` while root dev tooling shares hoisted `vite@7.3.8`.
- **Not Yet Implemented Minor Items:** Outbound `Our Space` invitation cancel button (pending invites expire after 7 days); backend feedback endpoint (feedback is intentionally local-only).

---

## 5. Required Environment Variables (Summary — No Values)

- **Backend (`server/`):** `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `ROOM_TTL_MS`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`, `TRUST_PROXY_HOPS` (`1` on Render/Fly), `ENABLE_ADULT_DECK` (`false` for public release), `SUPABASE_URL`, `SUPABASE_SECRET_KEY` *(server-only)*.
- **Frontend (`client/`):** `VITE_API_BASE_URL`, `VITE_SOCKET_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` *(browser-safe)*, `VITE_STUN_URLS`, optional `VITE_TURN_*`, `VITE_ENABLE_EXPERIMENTAL_PLAYOUT_DELAY`.

---

## 6. Deployment Blockers (Must Complete Before Public Launch)

1. Execute [`PHASE5C_MANUAL_TEST_PLAN.md`](file:///d:/aikya/docs/testing/PHASE5C_MANUAL_TEST_PLAN.md) (Tests 1–12), especially 2-device calling, tab/system audio, `sync-test.html` A/V sync offset, and real-inbox Auth email confirmation/reset.
2. Replace temporary `<BrandLogo />` placeholder with finalized Aikya brand assets.
3. Configure custom SMTP (e.g., free-tier provider limits verified) and Supabase Redirect URLs for production domain.
4. Set `TRUST_PROXY_HOPS` to match production host topology, verify CORS `CLIENT_ORIGIN` has no localhost entries, and keep `ENABLE_ADULT_DECK=false`.
5. Initialize Git repository & configure CI checks (typecheck, lint, test, build) and uptime health-check monitoring against `/api/health`.
6. Decide on TURN relay strategy and document backup/export schedule (given free-tier PITR absence).
