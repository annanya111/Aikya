# Aikya — Development Roadmap & Phase 1 Implementation Plan

**Status:** Phase 0 Updated (Persistent Room & 3-Engine Clarifications) — Awaiting Explicit Approval for Phase 1

---

## 1. High-Level Roadmap

```text
Phase 0 (NOW)   ──► Planning, Brand Identity, Assets, Wireframes, Feasibility & Architecture
Phase 1         ──► Technical POC (Persistent Room + Communication Engine + Basic Screen Share + Stats)
Phase 2         ──► Media Sharing Engine / Aikya Sync (Adaptive Profiles, Stereo Media Audio, Sync Tests)
Phase 3         ──► Complete UI Shell (Experience Switcher: Just Talk / Aikya Play / Aikya Cinema, Themes)
Phase 4         ──► Multiplayer Engine / Aikya Play (Wave 1 → Flagship Ludo → Chess & Social Games + Chat)
Phase 5         ──► Security Audit, Cross-Browser/Network Benchmarks & Free-Tier Deployment
```

### Phase Exit Gates
- **Phase 0 → Phase 1:** Explicit user approval of updated Phase 0 architecture, wireframes, brand assets, and zero-budget plan.
- **Phase 1 → Phase 2:** Two real browsers connect in one persistent room with live audio, video, screen sharing (+ audio where supported), real `getStats()`, and clean leave/rejoin.
- **Phase 2 → Phase 3:** Aikya Sync profiles with hysteresis, best-effort stereo multimedia audio, 3-source volume architecture foundation (voice + shared media + ducking), ICE restart, and real flash-and-beep sync baseline measurements.
- **Phase 3 → Phase 4:** All 7 pages + Daylight/Moonlight themes + persistent RoomShell switching cleanly between `Just Talk`, `Aikya Play` slot, and `Aikya Cinema` with zero WebRTC teardown.
- **Phase 4 → Phase 5:** Complete chat + server-authoritative Multiplayer Engine verified across Wave 1 validators → Flagship **Ludo** → **Chess** & remaining games — all playable with live cameras & mics active and zero screen sharing required.
- **Phase 5 → Release:** Security review, full acceptance criteria verification, honest comparative benchmarks, and explicit approval before any `git push` or deployment.

---

## 2. Detailed Phase 1 Implementation Plan (Technical POC)

> **Guiding Principle:** Prove the **Communication Engine** and **Media Sharing Engine** foundation first inside a clean persistent room shell. Keep UI functional and Aikya-branded (using Phase 0 `tokens.css` & SVG logo assets) without spending time on full landing-page polish or game boards yet.

### Step 1.1 — Monorepo & Tooling Bootstrap
- Initialise Git repo locally (no remote push without approval).
- Create root `package.json` with npm workspaces (`client`, `server`, `shared`) — using **`npm.cmd`** on Windows PowerShell.
- Configure strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint, Prettier, and Vitest.

### Step 1.2 — Shared Contracts (`shared/`)
- `shared/types/room.ts` — Room metadata, participant state, active experience enum (`'just-talk' | 'aikya-play' | 'aikya-cinema'`).
- `shared/types/signaling.ts` — Typed Socket.io events for rooms, WebRTC signalling, media/screen state.
- `shared/types/game.ts` — Base contract placeholders (`gameSessionId`, `version`, `eventId`, invite envelope) so Phase 4 slots in without refactoring room protocols.
- `shared/schemas/room.schema.ts` — Zod runtime validators for HTTP & Socket payloads.
- `shared/constants/limits.ts` — Max participants (`2`), room TTL, rate limits.

### Step 1.3 — Signalling Backend (`server/`)
- Express + HTTP + Socket.io with strict `CLIENT_ORIGIN` CORS, Helmet, and rate limiting.
- CSPRNG room IDs (`crypto.randomBytes(12).toString('base64url')`).
- `IRoomRepository` + `InMemoryRoomStore` with TTL expiry cleanup.
- REST routes: `GET /api/health`, `POST /api/rooms`, `GET /api/rooms/:roomId`.
- Socket handlers with server-side membership validation: `room:join`, `rtc:offer`, `rtc:answer`, `rtc:ice-candidate`, `rtc:media-state`, `rtc:screen-state`, `room:leave`, `room:error`.
- Redacted logging (never log SDP, tokens, chat text, or media).

### Step 1.4 — Independent Client Engines (Phase 1 Core)
- `services/socket/signalingClient.ts` — Typed Socket.io wrapper.
- `services/webrtc/peerManager.ts` — **Communication Engine** (Perfect Negotiation, `camStream`, ICE restart, optional TURN env vars, full cleanup).
- `services/media/deviceManager.ts` — `getUserMedia()`, device enumeration, permission errors, `replaceTrack()`.
- `services/media/screenShareManager.ts` — **Media Sharing Engine** (`getDisplayMedia()`, separate `screenStream` keeping video+audio together, speech-DSP disabled for media audio, audio-presence detection, `onended` cleanup).
- `services/network/statsCollector.ts` — Feature-detected live `pc.getStats()` reader (zero mocked metrics).
- `providers/CallProvider.tsx` — Persistent room-level owner of `RTCPeerConnection` above experience views.

### Step 1.5 — Minimal Persistent Room POC UI (`client/src/`)
- Minimal Create/Join page + Pre-join Lobby + Meeting Room (`Just Talk` & `Aikya Cinema` toggle + placeholder `Aikya Play` slot proving experience switching keeps WebRTC connected!) + Post-Call page.
- Expandable live raw `getStats()` diagnostics panel.

---

## 3. Phase 4 — Aikya Play Staged Game Rollout (Why Order Matters)

1. **Core Multiplayer Engine (`server/src/games/engine/`):**
   - `GameSessionManager` (`gameSessionId`, invite/accept/decline/cancel, seat assignment, monotonic `version`, `eventId` dedupe buffer, `crypto.randomInt()` RNG, reconnect snapshot restoration, rematch, `game:exit`).
   - Client `GameShell` with Side-by-Side / Floating PiP / Minimised camera layouts, live mic/cam persistence, independent Game SFX volume, accessible piece styling, and separate **Exit Game** vs **Leave Call** actions.
2. **Wave 1 — Architecture Validators (Simple Rules):**
   - **Tic-Tac-Toe** (turn management, win/draw, versioning, dedupe, rematch).
   - **Rock Paper Scissors** (simultaneous hidden commit/reveal so server hides opponent choice until both lock in).
   - **Connect Four** (gravity validation, diagonal win checks, reconnect mid-game).
3. **Wave 2 — Flagship Experience:**
   - **Ludo** (full legal rule engine: server-generated dice, leaving home on 6, safe squares, captures, extra turns, three-sixes rule configurable, block/home-stretch rules, exact-roll finish, accessible Aikya piece colours + shapes, crisp animations that don't strain WebRTC).
4. **Wave 3 — Extended Library:**
   - **Chess** (full legal moves, castling, en passant, promotion, check/checkmate/stalemate/draw).
   - **Draw and Guess** (throttled Canvas stroke sync over Socket.io, server-held secret word, turn guessing).
   - **Would You Rather** & **Truth or Dare** (server-shuffled prompt decks, synced reveals & turn flow).
5. **Future Backlog (`Aikya Play` / `Aikya Together`):** Carrom, pool, card games, puzzles, cooperative games, whiteboard, shared Pomodoro, shared notes.
