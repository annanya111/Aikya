# Aikya — Phase 6 Product Completion Audit & Roadmap

**Audit Date:** 2026-12-22  
**Scope:** Full inspection of `shared/`, `server/`, `client/`, `supabase/migrations/`, and product requirements prior to Phase 6 code changes.  
**Real-Device QA Status:** Phase 5C manual testing is intentionally postponed until product development completes. Do **not** claim real-device camera/mic/screen-audio/A/V-sync tests have passed.

---

## 1. Feature Completeness Matrix

Legend: **Full** = implemented end-to-end · **Partial** = core works but key journey piece missing · **UI-Only/Mocked** = surface exists without live wiring · **Missing** = not yet implemented · **Blocked** = external config / browser / legal limit

| Feature Area | Status | Notes & Evidence |
| --- | --- | --- |
| Landing Page, Create Room, Join Room | **Full** | Warm Ivory + Sage / Blush editorial flows, guest-first CTAs, validation, expiry/full states |
| Pre-Join Lobby (camera preview, mic meter, devices) | **Full** | Real Web Audio `MicLevelMeter`, device switching, permission denial guidance |
| WebRTC Persistent 1:1 Calling (`Just Talk`) | **Full** *(manual QA pending)* | W3C Perfect Negotiation, separate cam/screen streams, bounded `RecoveryStateMachine` |
| Smart Screen Sharing (`Aikya Cinema`) | **Full** *(manual QA pending)* | `getDisplayMedia()`, speech DSP disabled, stereo Opus SDP tuning, single-presenter lock, honest missing-audio notice |
| Aikya Sync Engine + Audio Mixer + Diagnostics | **Full** *(manual QA pending)* | 5 profiles, delta `getStats()`, optional RMS ducking, collapsible Diagnostics drawer |
| **In-Room Real-Time Chat** | **Missing → Phase 6A** | No `chat:send` / `chat:message` events or chat drawer inside `RoomPage.tsx` (required by PRD §8 & during games) |
| **In-Room Participant & Room Info Panel** | **Missing → Phase 6A** | Only top status badge exists; no drawer showing self/peer media states, role, invite link, expiry |
| Call Persistence Across `Just Talk ↔ Cinema ↔ Play` | **Full** | Single `CallProvider` outside route/experience layout; verified live via 2-client Socket.IO test |
| All 28 Seeded Playable Games (`Aikya Play` & `Together`) | **Full** | Every ID in `playableGameIdSchema` & `games` SQL seed matches a registered adapter in `server/src/games/registry.ts` (7 social + 4 basic + 3 flagship + 6 arcade + 8 together = **28/28**) |
| `Truth or Dare` 216 Prompts + Mutual `Spicy 18+` Opt-In | **Partial / Blocked** | Works with dual opt-in in-room; **blocked for public release** until formal age verification replaces self-declared confirmation |
| Supabase Auth (signup, login, logout, reset, profile) | **Full** *(real-inbox email pending)* | Verified live (57/58 in Phase 5A; real-inbox confirmation link click deferred to Phase 5C) |
| Friendships (`My People`) | **Partial → Phase 6A** | Search, request, accept, reject, block, remove work live; missing quick **"Start call"** action on accepted friends |
| **`Our Space` Invite Friend UI** | **Partial → Phase 6A** | Backend `POST /api/account/spaces/:spaceId/invitations` & `accountApi.inviteToSpace` exist, **but `SpaceDetailPage` has no UI to pick & invite a friend** |
| `Our Space` Notes (optimistic `409`) & Bucket List | **Full** | Verified live against Supabase PostgreSQL & RLS |
| **Cross-Device Preferences Sync** | **Partial → Phase 6A** | `user_preferences` table + `/api/account/preferences` exist, **but client never fetches or saves preferences after sign-in** |
| Match History & Favourites | **Full** | Derived W/L/D stats, idempotent completed competitive match persistence, star toggle in Play lobby |
| Post-Call Page | **Partial → Phase 6B** | Shows real connected duration, rejoin, create new, return home; optional lightweight feedback card missing |
| Optional Room Lock / Waiting Room / Host Kick | **Missing → Phase 6B** | Documented in PRD §9; `InMemoryRoomStore` enforces 2-person cap & TTL but has no lock toggle or knock queue |
| Legacy Unused `HomePage.tsx` | **Cleanup → Phase 6B** | Superseded by `LandingPage.tsx` / `CreateRoomPage.tsx` / `JoinRoomPage.tsx`; not mounted in `App.tsx` |
| `zod@4` & `vitest@5` Dependency Remediation | **Planned → Phase 6C** | Controlled separate upgrades (see `PHASE5C_MANUAL_TEST_PLAN.md`) |
| Production `trust proxy` & Remaining Socket Rate Limits | **Planned → Phase 6C** | Needed before Render/Vercel public deployment |
| Final Brand Logo | **Blocked (by owner)** | Temporary placeholder preserved modularly in `<BrandLogo />` |
| TURN Relay Server | **Blocked (₹0 constraint)** | Public STUN only for dev; strict NATs require TURN in production |
| Real-Device 2-Browser & A/V Sync Benchmark | **Deferred → Phase 5C** | Postponed until Phase 6 features complete |

---

## 2. Prioritized Phase 6 Implementation Plan

### Phase 6A — Core Missing User Journeys *(Implemented in this run)*
1. **In-Room Ephemeral Real-Time Chat**
   - *Dependencies:* `shared/src/events.ts`, `shared/src/schemas.ts`, `server/src/sockets/registerSignalingHandlers.ts`, `client/src/stores/useRoomStore.ts`, `client/src/providers/CallProvider.tsx`, `client/src/components/calls/RoomDrawer.tsx`, `client/src/pages/RoomPage.tsx`.
   - *Privacy:* Ephemeral room-only relay via Socket.IO (**never** stored in PostgreSQL or logged), max 500 chars, per-socket rate limit (`15 msgs / 5s`).
   - *Acceptance criteria:* Both peers exchange messages during `Just Talk`, `Cinema`, AND active `Aikya Play` games without disrupting WebRTC; unread badge increments when drawer closed; cleared on room leave.
2. **In-Room Participants & Room Info Drawer**
   - *Dependencies:* Shares the new collapsible `RoomDrawer` with Chat (`Chat` / `Participants` tabs).
   - *Acceptance criteria:* Shows self & peer names, roles (`Host` / `Guest`), live mic/cam/sharing indicators, copy invite link button, and room expiration time.
3. **`Our Space` Invite Friend UI (`SpaceDetailPage`)**
   - *Dependencies:* Existing `accountApi.listFriendships()` & `accountApi.inviteToSpace()`.
   - *Acceptance criteria:* When a space has no partner yet, owner/member sees accepted friends from `My People` with one-click **Invite** button; handles errors/pending state cleanly; hides invite control once space has 2 active members.
4. **Cross-Device Preferences Sync**
   - *Dependencies:* Existing `accountApi.getPreferences()` & `accountApi.updatePreferences()`, `AuthProvider.tsx`, `useRoomStore.ts`, `SettingsDrawer.tsx`.
   - *Acceptance criteria:* Signed-in users automatically hydrate theme, quality mode, volumes, and reduced-motion from Supabase on login; changes debounce-sync back to Supabase without blocking guests (`localStorage` stays default for guests).
5. **`My People` Quick Call Action**
   - *Acceptance criteria:* Accepted friend cards include a **Start room** link to `/create` for smoother call initiation.

### Phase 6B — Host Controls & Final Product Polish *(Next Sub-Phase)*
- Optional **Room Lock** toggle (host prevents new joins even if slot opens) and simple **Post-Call** optional rating/note (local/privacy-safe).
- Remove dead `client/src/pages/HomePage.tsx` after confirming zero references.
- Minor visual polish from Phase 3 notes (Moonlight theme toggle focus ring, Lobby muted mic button contrast).

### Phase 6C — Controlled Security & Dependency Remediation
- Controlled `zod@3 → 4` upgrade across `shared`, `server`, `client` (fixes HIGH prod advisory `GHSA-mrhx-c7xc-m3w5`).
- Controlled `vitest@3 → 5` dev-only upgrade (fixes `tinypool` / `@vitest/mocker` advisories).
- Add `app.set('trust proxy', 1)` for production reverse-proxy rate limiting + per-socket limiters on remaining game/room events.

### Phase 6D — Public Release Gates
- Feature-flag `Spicy 18+` deck off for public builds until formal age-assurance requirements are met.
- Execute Phase 5C real-device manual testing plan (2-browser, desktop↔mobile, tab/system audio, `sync-test.html` A/V sync offset, real-inbox Auth).
