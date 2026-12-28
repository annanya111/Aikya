# Aikya — Development Progress Checklist

**Last Updated:** 2026-12-21 (Phase 4.5 implementation complete — awaiting live Supabase credentials & Phase 5 approval)  
**Active Phase:** Phase 4.5 — Implemented (mocked persistence tests passing; live Supabase & real-device tests deferred to Phase 5)

---

## Phase 0 — Planning, Branding & Feasibility
- [x] Inspect active workspace (`D:\aikya`) and confirm empty state
- [x] Verify Node.js (`v24.11.0`), npm (`11.6.1` via `npm.cmd`), Git (`2.51.2`), PowerShell (`5.1`), Chrome/Edge availability
- [x] Document PowerShell `npm.ps1` ExecutionPolicy constraint (`use npm.cmd`)
- [x] Apply official **Aikya** brand identity throughout (replacing Nearli draft name)
- [x] Create original Aikya SVG logo suite in `client/public/brand/`
  - [x] `logo-primary.svg`
  - [x] `logo-horizontal.svg`
  - [x] `logo-stacked.svg`
  - [x] `logo-dark.svg`
  - [x] `logo-light.svg`
  - [x] `logo-monochrome.svg`
  - [x] `brand-symbol.svg`
  - [x] `favicon.svg`
- [x] Generate raster PNG icons in `client/public/brand/` (`favicon-32.png`, `app-icon-192.png`, `app-icon-512.png`, `apple-touch-icon.png`)
- [x] Verify WCAG 2.1 contrast ratios mathematically across Daylight & Moonlight palettes
- [x] Create CSS custom property design tokens (`client/src/styles/tokens.css`)
- [x] Create `.gitignore` and `.env.example` (no real credentials)
- [x] Refine Phase 0 docs for persistent-room 3-experience model (`Just Talk`, `Aikya Play`, `Aikya Cinema`), 3 independent engines, flagship **Ludo** + server-authoritative game engine, and 3-source audio (incl. best-effort stereo multimedia)
- [x] Create UI wireframes document (`docs/branding/UI_WIREFRAMES.md`)
- [x] Complete full Phase 0 documentation suite (16 docs)

## Phase 1 — Technical Proof of Concept *(Implemented — Pending Manual 2-Browser Verification & Phase 2 Approval)*
- [x] Initialise npm workspaces (`client`, `server`, `shared`) & strict TypeScript configs
- [x] Define shared types, Zod schemas & constants (incl. single-presenter & experience contracts)
- [x] Implement Express + Socket.io signalling server with RoomStore, TTL, reconnect grace, rate limits & atomic presenter lock
- [x] Implement persistent `CallProvider` + WebRTC Perfect Negotiation engine with separate cam/screen streams
- [x] Implement `getDisplayMedia()` screen sharing with speech-DSP disabled, audio detection & honest missing-audio notice
- [x] Implement optional collapsible `Diagnostics` panel reading real `getStats()` (hidden by default)
- [x] Build minimal Aikya-branded persistent RoomShell UI (Home, Lobby, Room with `Just Talk`/`Aikya Play` slot/`Aikya Cinema`, draggable/resizable floating camera tiles, hide self/peer, 3-source audio mixer, Post-Call)
- [x] Pass strict TypeScript check, ESLint (`--max-warnings 0`), production builds, 12/12 Vitest tests, and live server smoke test
- [ ] Run manual two-browser media/screen-share & flash-and-beep baseline test on desktop Chrome + Edge *(documented in `docs/testing/PHASE1_VERIFICATION.md`)*

## Phase 2 — Aikya Sync Engine *(Implemented — Automated Checks Green, Manual Benchmarks Deferred to Final Testing)*
- [x] Modular Sync Engine under `client/src/services/sync/` (`types`, `qualityProfiles`, `networkQualityClassifier`, `adaptiveQualityController`, `recoveryStateMachine`, `audioDuckingEngine`, `sdpHelpers`, `syncEngine`)
- [x] Real-time `getStats()` pub/sub outside global store (zero unnecessary video-tile re-renders; `DiagnosticsPanel` subscribes only when open)
- [x] Network quality grades (`Excellent`, `Good`, `Fair`, `Poor`, `Reconnecting`) with documented thresholds & asymmetric hysteresis
- [x] 5 adaptive quality profiles (`Auto`, `Cinema`, `Gaming`, `Meeting`, `Lite`) with cooldowns, single-step recovery & camera bandwidth throttling during share
- [x] Optional real Web Audio API RMS speech-activity ducking monitor (zero duplicate playback, clean `AudioContext` teardown)
- [x] Best-effort targeted Opus stereo SDP negotiation strictly for shared multimedia audio (`screenAudioMid`)
- [x] Deterministic recovery state machine preserving live WebRTC media during temporary signalling drops
- [x] Neutral-first experience accents verified WCAG AA (`Just Talk` Sage, `Aikya Play` Deep Dusty Rose `5.48:1`, `Aikya Cinema` Deep Terracotta `4.99:1`)
- [x] Manual Flash-and-Beep calibration fixture created at `client/public/sync-test.html`
- [ ] Run real-device Flash-and-Beep A/V sync benchmarks vs. WebRTC baseline & Google Meet *(deferred to final testing phase)*

## Phase 3 — Premium User Interface *(Implemented — Automated Checks & Multi-Viewport Visual Review)*
- [x] Editorial Landing Page (Warm Ivory + Sage Green only; authentic room preview; `Just Talk`/`Cinema`/`Play`/`Together` showcase; How it works; Privacy; zero fake testimonials/metrics)
- [x] Dedicated Create Room (`/create`) & Join Room (`/join`) pages (Warm Ivory + Blush Pink + Dark Cocoa)
- [x] Polished Pre-join Lobby with **real** Web Audio `MicLevelMeter`, device selection & permission guidance
- [x] Unified persistent RoomShell (`Just Talk` focus mode + hide self/peer, `Aikya Cinema` terracotta stage + docked/floating cams + fullscreen, `Aikya Play` dusty-rose lobby with 24+ categorized `Coming Soon` games & Phase 4 layout previews)
- [x] 6-section `SettingsDrawer` (Appearance, Audio, Video, Connection Quality, Accessibility incl. reduced-motion override, Privacy)
- [x] Minimisable/draggable/resizable `FloatingCameraTile` with keyboard alternatives
- [x] `PostCallPage` showing **real** connected call duration when a call actually connected
- [x] Route-level lazy loading (`React.lazy` + `Suspense`) for faster initial Landing Page bundle
- [x] Temporary placeholder logo preserved modularly inside `<BrandLogo />` (not redesigned)

## Phase 4 — Aikya Play & Aikya Together *(Implemented — Automated Checks Run Next; Manual 2-Device Play Deferred to Phase 5)*
- [x] Shared multiplayer infrastructure (`GameSessionManager`, typed `GameAdapter`, monotonic `version`, `eventId` dedupe, private `getView()`, invite accept/decline/cancel/conflict, reconnect snapshot, `game:exit` ≠ `room:leave`)
- [x] Phase 4A: 7 social/conversation games + **216 unique original Truth or Dare prompts** across 8 decks (dual mutual adult opt-in/withdrawal on `Spicy 18+`)
- [x] Phase 4B: Tic-Tac-Toe, Rock Paper Scissors (hidden commit/reveal), Connect Four, Memory Match (hidden unrevealed cards)
- [x] Phase 4C: Flagship **Ludo** (full server-authoritative rules), **Chess** (`chess.js` BSD-2-Clause), **Draw and Guess** (compact validated strokes + hidden word)
- [x] Phase 4D: 6 lightweight server-tick arcade games (Pong, Snake Battle, Traffic Dodge, Mini Racing, Air Hockey, Mini Golf)
- [x] Phase 4E: 8 temporary room-scoped **Aikya Together** activities (Pomodoro, Study Together, Virtual Coffee, Virtual Date, Shared Whiteboard, Shared Notes, Bucket List, Quizzes)
- [x] Lazy-loaded `ActiveGameStage` + Web Audio `gameSfx` respecting `gameSfxVolume` + `GameInviteBanner`
- [ ] Full manual two-device gameplay + video-call CPU benchmark *(deferred to Phase 5)*

## Phase 4.5 — Database, Authentication & Persistence *(Implemented — Mocked Tests Green, Live Supabase Credentials Pending)*
- [x] `@supabase/supabase-js` installed in `server` and `client`; `.env.example` updated (`SUPABASE_URL`, `SUPABASE_SECRET_KEY` server-only, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` browser-safe)
- [x] 3 versioned SQL migrations in `supabase/migrations/` (15 normalized tables, triggers, `is_shared_space_member()`, deny-by-default RLS, 28-game dev seed)
- [x] Shared contracts & Zod schemas in `shared/src/account.ts`
- [x] Hybrid persistence layer: `IPersistenceRepository`, `SupabasePersistenceRepository`, `InMemoryPersistenceRepository` (test-only), graceful `null`/guest-first mode (`503` on `/api/account/*`, guest rooms unaffected)
- [x] Express auth middleware (`createRequireAuth`, Bearer JWT check) + full `/api/account/*` REST API + optional Socket.IO handshake identity binding + idempotent non-blocking game-result hook (skips sensitive social games)
- [x] Independent `AuthProvider` mounted outside `CallProvider` (never disrupts active WebRTC calls)
- [x] Lazy-loaded neutral-first pages: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/profile`, `/people`, `/spaces`, `/spaces/:spaceId`, `/history` + subtle Landing header link & optional Play lobby favourite star
- [x] Mocked integration test suite `server/tests/persistence.test.ts` (7 tests, all passing; total suite 11/11 files, 40/40 passed)
- [x] Documentation: `docs/DATABASE_ARCHITECTURE.md` (ER diagram, RLS matrix, free-tier setup guide, limitations, mocked vs. live status)
- [ ] Provision free-tier Supabase project, apply migrations & verify live DB/Auth/RLS *(requires product owner credentials — deferred to Phase 5)*

## Phase 5 — Security, Testing & Deployment *(Not Started)*
- [ ] Full security audit & threat-model check
- [ ] Cross-browser compatibility test matrix execution
- [ ] Controlled network-degradation & comparative Google Meet benchmark
- [ ] Free-tier deployment verification (Vercel + Render WebSockets)
- [ ] Production deployment *(requires explicit approval)*
