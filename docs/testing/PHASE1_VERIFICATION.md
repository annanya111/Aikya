# Aikya — Phase 1 Verification Report

**Date:** 2026-12-19  
**Environment:** Windows PowerShell 5.1, Node.js `v24.11.0`, npm `11.6.1` (`npm.cmd`)

---

## 1. Automated Verification Results (Actual Run Output)

| Check | Command | Result |
| :--- | :--- | :--- |
| TypeScript Strict Check (`shared`, `server`, `client`) | `npm.cmd run typecheck` | **PASSED** (0 errors) |
| Production Build (`shared` tsc, `server` tsc, `client` Vite) | `npm.cmd run build` | **PASSED** (`dist/assets/index-DSHgyfxY.js` 381.16 kB / gzip 116.60 kB, CSS 20.85 kB / gzip 5.36 kB, built in 3.27s) |
| ESLint (`--max-warnings 0`) | `npm.cmd run lint` | **PASSED** (0 errors, 0 warnings across Aikya code; `.agents/**` excluded) |
| Vitest Unit + Integration Tests | `npm.cmd test` | **PASSED** — 4 test files, **12 / 12 tests passed** in 1.72s |
| Live Production Server Smoke Test | `node server/dist/index.js` (ephemeral port `3099`) | **PASSED** — `/api/health` 200 OK, `POST /api/rooms` created valid CSPRNG room ID, `GET /api/rooms/:id` returned `exists: true, isFull: false, participantCount: 0`, process terminated cleanly |

### Test Files Executed
1. `shared/tests/schemas.test.ts` (3 tests) — strict room ID regex, trimmed/bounded display & room names, experience modes & screen share schema.
2. `server/tests/roomStore.test.ts` (4 tests) — CSPRNG uniqueness & 2-participant cap, expired/missing room rejection, atomic single-presenter screen-share arbitration + leave reset, reconnect grace window restoration & eviction.
3. `server/tests/signaling.test.ts` (3 tests) — REST health & room lifecycle, live 3-client Socket.io room join + 3rd participant `ROOM_FULL` block + scoped SDP relay + simultaneous screen share race arbitration + experience sync + explicit leave freeing seat, malformed payload safety.
4. `client/tests/deviceManager.test.ts` (2 tests) — friendly mapping of permission denied, not found, busy, overconstrained, and unknown media errors.

---

## 2. Manual Two-Browser & Flash-and-Beep Validation (Pending User Execution)

Because this environment has no interactive webcam, microphone, or desktop tab-audio capture, **real two-browser media tests and A/V sync measurements have NOT been fabricated and remain pending on your desktop** (Chrome + Edge are both installed locally):

1. Start both servers locally:
   - Terminal 1: `npm.cmd run dev:server` (http://localhost:3001)
   - Terminal 2: `npm.cmd run dev:client` (http://localhost:5173)
2. Open `http://localhost:5173` in **Google Chrome** and create a room → enter display name → join.
3. Open the copied invitation link in **Microsoft Edge** (or Chrome Incognito) → verify room shows 1 waiting participant → join.
4. Confirm both participants see/hear each other; test opening **Diagnostics** and note `PC Instance` (`pc-1`).
5. Switch `Just Talk` → `Aikya Play` → `Aikya Cinema` → `Just Talk` and verify `PC Instance` stays identical and audio/video never drop.
6. Test **Hide self** (confirm peer still sees your live video) and **Hide peer** (confirm voice stays audible).
7. Open a third browser window with the same link and confirm **This room is full** is shown.
8. Test **Share** on a browser tab **with** "Share tab audio" enabled (confirm remote hears audio + independent voice/media sliders work) and on an app window **without** audio (confirm honest missing-audio banner appears).
9. Test **Stop Sharing** (both in-app button and browser native bar) and verify the call continues uninterrupted.
10. Test an authorised **flash-and-beep calibration video** in a shared tab: record observations of perceived audio-video offset, latency, freezes, and `Diagnostics` RTT/jitter/loss/fps before moving to Phase 2.
11. Click **Leave Call** and confirm camera LED turns off immediately and `PostCallPage` lets you rejoin or create a new room.

---

## 4. Live Browser UI & Flow Review Findings (Fixed in Phase 1)
Reviewed desktop (`1280×800`) and mobile (`390×844`) against `http://localhost:5173` (with `http://localhost:3001` signalling live):
- **Fixed — `Leave Call` race condition:** Calling `leaveCall()` before `navigate()` cleared `self` synchronously, causing `<Navigate to="/room/:id">` to hijack navigation back to the Lobby instead of `/post-call/:id`. Fixed using `leavingRef` + calling `navigate()` before `leaveCall()`.
- **Fixed — Audio slider default `0%` bug:** `Number(localStorage.getItem(key))` evaluated `Number(null)` as `0`, muting fresh visitors' sliders (`0%` instead of `90% / 60% / 40%`). Fixed null/empty check in `useRoomStore.ts`.
- **Fixed — `Hide self` grid column bug:** Hiding self preview left the remote tile stuck at half-width (`md:col-span-2` was only on `hideRemoteVideo`). Fixed in `RoomPage.tsx`.
- **Fixed — Accessibility label:** Added explicit `aria-label="Shared multimedia audio volume"` to the range slider in `AudioMixerPopover.tsx`.
- **Visual note (Moonlight):** `/brand/logo-dark.svg` shows a slightly darker backing rectangle in dark mode — left untouched intentionally because the logo is kept as a temporary placeholder.
- **Not installed:** Playwright (`@playwright/test`) is not installed locally and was not added to respect the no-extra-dependencies constraint. Two-participant **automated signalling** is verified via real Socket.io integration tests (`server/tests/signaling.test.ts`); **real two-browser WebRTC media + screen-audio + flash-and-beep A/V sync testing remains pending manual execution on Chrome + Edge.**

## 3. Known Phase 1 Issues / Notes
- `npm.cmd install` reported `4 vulnerabilities (1 moderate, 1 high, 2 critical)` in transitive dev/workspace packages — review carefully via `npm.cmd audit` before public deployment (do not run `--force` blindly).
- `eslint@9.39.5` logged a deprecation notice; upgrade carefully in maintenance pass if desired.
- Local audio ducking checkbox in `AudioMixerPopover` stores the user preference cleanly, while real Web Audio analyser ducking DSP is intentionally scheduled for **Phase 2**.
- Game invites, Ludo, Chess, and chat are intentionally **not** implemented yet (Phase 4 scope); `Aikya Play` currently shows a clear preview stage proving experience switching keeps WebRTC alive.
- Screenshot captures of the live interactive app were not taken inside this headless sandbox (Chromium headless cannot render inside the sandbox).
