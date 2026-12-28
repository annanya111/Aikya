# Aikya — Phase 5C Comprehensive Real-World Testing Plan

**Status:** Planning stage only (no deployment, no code/SQL/dependency changes).  
**Local Servers:** Backend `http://localhost:3001` · Frontend `http://localhost:5173`  
**Calibration Fixture:** [`client/public/sync-test.html`](file:///d:/aikya/client/public/sync-test.html) (`http://localhost:5173/sync-test.html`)

> **Important:** Use **headphones** during two-browser / same-room testing to prevent acoustic feedback loops. Record actual observed values only — never estimate or invent latency, FPS, or sync offset numbers.

---

## Pre-Test Setup Checklist

- [ ] Confirm `http://localhost:3001/api/health` returns `status: "ok"`, `persistence: "supabase"`.
- [ ] Confirm `http://localhost:3001/api/persistence/status` returns `configured: true`, `mode: "supabase"`.
- [ ] Have **desktop Chrome** and **desktop Edge** ready, plus **1 mobile device** (iOS Safari or Android Chrome).
- [ ] *(For Test 2 across devices on local Wi-Fi)* Start Vite with `--host` or use LAN IP on the same trusted Wi-Fi (**note:** mobile browsers require **HTTPS** for `getUserMedia()` on non-localhost IPs — use localhost USB port-forwarding via `chrome://inspect` / `adb reverse` or a temporary local HTTPS tunnel only when approved).
- [ ] Prepare **1 real disposable email inbox** for Test 10 (do not use `@example.com`).

---

## Manual Test Matrix (Tests 1–12)

### Test 1 — Chrome-to-Edge Two-Browser Camera & Microphone Call
- **Steps:**
  1. Open `http://localhost:5173/create` in **Chrome**, create a room as guest, copy the invite link.
  2. Open the invite link in **Edge**, grant camera/mic permissions in the lobby, verify the live `MicLevelMeter` moves when speaking.
  3. Join the room from both browsers.
  4. Toggle mic mute/unmute, camera off/on, and switch audio/video devices (if multiple exist).
  5. Test `Hide self preview` (confirm remote peer still sees your camera!) and `Hide remote video`.
- **Expected Result:** Both peers see and hear each other smoothly with zero echo, accurate mute/camera-off indicators, and clean `Hide self` layout expansion.
- **Evidence to Collect:** Screenshots of both browsers connected side by side, console logs confirming zero errors, browser version numbers.
- **Pass Criteria:** Bidirectional audio + video within 10s, mute/unmute reflected on remote side <1s, zero uncaught console errors.
- **Fail Criteria:** One-way media, frozen video, self-echo loop with headphones, or remote peer losing video when sender hides own preview.
- **Known Limitations:** Same physical camera cannot always be opened concurrently by two desktop apps on Windows — use one virtual camera / phone camera / second device if Windows locks the webcam.

---

### Test 2 — Two-Device Calling (Desktop-to-Mobile)
- **Steps:**
  1. Connect a mobile device (Android Chrome or iOS Safari) via `adb reverse` / secure origin to reach the local app.
  2. Create a room on **Desktop Chrome** and join from **Mobile**.
  3. Speak both ways, rotate mobile between portrait and landscape, tap audio/video controls, test floating camera tile drag/minimise.
  4. Toggle between **Daylight** and **Moonlight** themes on mobile.
- **Expected Result:** Clean responsive layout, clear two-way audio/video, no horizontal overflow, usable touch targets (>=40px), smooth orientation switch.
- **Evidence to Collect:** Mobile portrait + landscape screenshots, desktop screenshot, audio clarity notes.
- **Pass Criteria:** Stable >=2-minute call with clear voice, zero clipped controls or overlapping video tiles.
- **Fail Criteria:** Unusable layout overlap, dropped mic after rotation, or blocked playback requiring reload.
- **Known Limitations:** Mobile browsers enforce **HTTPS** for `getUserMedia()` on non-localhost addresses; iOS Safari may pause Web Audio or background tabs aggressively when locked.

---

### Test 3 — Screen Sharing With Browser-Tab Audio & System Audio
- **Steps:**
  1. Inside an active Chrome-to-Edge call, click **Cinema** → start sharing a **browser tab** playing royalty-free music/video with **Share tab audio** checked.
  2. Confirm remote peer hears stereo audio without speech-style muffling/noise suppression.
  3. Independently adjust **Remote voice volume**, **Shared media audio volume**, and toggle optional **Audio ducking** while speaking.
  4. Stop sharing and repeat choosing a **browser tab WITHOUT audio** (or application window without system audio).
  5. Repeat attempting **Entire screen + Share system audio** on Windows.
- **Expected Result:** Shared tab video + audio play cleanly on remote; independent sliders work without muting voice; missing shared audio shows an honest, non-technical notice instead of failing silently.
- **Evidence to Collect:** Screenshot of Cinema stage + Audio Mixer popover, remote observation of music fidelity (stereo vs. mono, clarity, ducking), missing-audio notice screenshot.
- **Pass Criteria:** Remote hears clear shared audio when enabled, zero duplicate echo playback, honest notice when audio unavailable, browser-initiated "Stop sharing" button cleanly ends share.
- **Fail Criteria:** Silent failure on missing audio, muffled/garbled music, duplicate audio, or call disconnecting when stopping share.
- **Known Limitations:** macOS/Linux/Firefox/Safari vary widely in tab/system audio capture. **Protected DRM content (Netflix/Prime/etc.) may appear black** by browser design — never attempt to bypass DRM.

---

### Test 4 — Camera + Microphone + Screen Sharing Simultaneously
- **Steps:**
  1. Establish two-way camera + mic call.
  2. Start screen sharing (with audio) from Presenter.
  3. Have **both** participants speak continuously for 2 minutes while Presenter scrolls/plays motion content.
  4. Confirm Presenter stops sharing — check camera and mic stay active immediately.
  5. Have the **other** participant start sharing (verify Presenter swap works cleanly).
- **Expected Result:** Camera tiles stay docked/floating and live alongside shared screen; continuous voice stays intelligible; stopping/swapping share never drops the call.
- **Evidence to Collect:** Screenshot during simultaneous share, Task Manager / browser CPU usage note, `Diagnostics` snapshot.
- **Pass Criteria:** Zero dropped audio, live camera motion continues for both peers, smooth presenter swap with zero stale black frames.
- **Fail Criteria:** Camera freezes/closes during share, `RTCPeerConnection` disconnects, or simultaneous second share overrides presenter.
- **Known Limitations:** On lower-end laptops, simultaneous 1080p screen + webcam encoding increases CPU load; switch Quality Profile to **Lite** or **Meeting** if needed.

---

### Test 5 — Experience Switching Without Disconnecting Calls
- **Steps:**
  1. With an active call (and optionally a live screen share), open the **Diagnostics** panel and note the connection instance / ICE state.
  2. Switch **Just Talk → Aikya Cinema → Aikya Play → Just Talk** rapidly 3 times.
  3. Open **Settings** drawer, toggle **Daylight ↔ Moonlight**, toggle **Reduced Motion**, and close drawer.
- **Expected Result:** Camera, mic, call timer, and peer connection stay **continuously connected** with zero audio cut-out or renegotiation storm.
- **Evidence to Collect:** Screenshot of each experience (`Just Talk`, `Cinema`, `Play`), note confirming zero audio gap & same active call timer.
- **Pass Criteria:** Continuous uninterrupted voice/video across all switches; zero `Leave` or reconnect flashes.
- **Fail Criteria:** Audio drops >0.5s, black camera reload, or new call session created on tab switch.
- **Known Limitations:** Mobile screen real estate stacks floating tiles cleanly above/below content.

---

### Test 6 — Game Invitations, Multiplayer Sync & Game Exit
- **Steps:**
  1. During a live call, Peer 1 opens **Aikya Play** and invites Peer 2 to **Ludo**.
  2. Test **Decline** first → confirm Peer 1 receives clean notice and call stays live.
  3. Re-invite → Peer 2 **Accepts** → play at least 6 full turns (rolls, entering tokens, safe square/capture if reached). Confirm both boards match exactly while continuing to talk.
  4. Click **Exit Game** → confirm both return to Just Talk with live video/audio.
  5. Repeat quick smoke round with **Tic-Tac-Toe**, **Rock Paper Scissors** (verify opponent pick stays hidden until reveal!), and **Connect Four**.
  6. Test **Truth or Dare** safe deck + confirm **Spicy 18+** requires dual mutual opt-in and disables when either withdraws.
- **Expected Result:** All moves synchronize server-authoritatively, hidden picks remain hidden until reveal, **Exit Game** never ends the call.
- **Evidence to Collect:** Side-by-side screenshots of matching Ludo boards, RPS hidden state screenshot, console log confirming zero errors.
- **Pass Criteria:** Zero board desyncs, out-of-turn clicks rejected, `Exit Game` preserves active call.
- **Fail Criteria:** Different dice/board state on each device, hidden RPS/Memory info leaked early, or `Exit Game` disconnecting the call.
- **Known Limitations:** Realtime arcade games (Pong/Mini Racing) depend on server tick latency; verify smoothness over real Wi-Fi vs. localhost.

---

### Test 7 — Wi-Fi Disconnection, Reconnection, ICE Recovery & Token Restore
- **Steps:**
  1. Start an active 2-device/2-browser call (optional: active Ludo match).
  2. **Brief drop (3–5s):** Disable Wi-Fi or toggle Chrome DevTools **Offline** on Peer 2, then turn back on within 5s.
  3. **Medium drop (10–15s):** Drop Peer 2 network for ~12s (within 20s server grace window), then restore.
  4. **Page refresh test:** Refresh Peer 2's tab inside the grace period? *(Verify whether reconnect token restores Peer 2 or gracefully returns to Lobby.)*
  5. **Long drop (>25s):** Disconnect Peer 2 beyond the 20s grace window — confirm Peer 1 sees clean `peer-left` / `expired` notice (no infinite hang).
  6. Verify `RecoveryStateMachine` caps ICE restarts at **3 attempts** (no infinite restart loop) when network stays offline.
- **Expected Result:** Recovery banner appears honestly (`Reconnecting…`), brief drops recover without user action, signaling drops preserve live media when possible, long drops release resources cleanly.
- **Evidence to Collect:** Screenshots of recovery status banner, exact recovery time in seconds, console log showing bounded ICE restart count.
- **Pass Criteria:** Recover within ~10s after network returns inside grace window; clean teardown beyond grace window; zero duplicate peer connections.
- **Fail Criteria:** Permanent stuck `connecting` state, duplicate audio streams after reconnect, or runaway ICE restart loop.
- **Known Limitations:** Symmetric NATs / strict corporate firewalls block direct P2P STUN — a paid/self-hosted TURN server is required to guarantee connectivity across restrictive networks.

---

### Test 8 — WebRTC Diagnostics & Performance Benchmarks
- **Steps:**
  1. During an active call + screen share, open the **Diagnostics** drawer on both peers.
  2. Record **3 snapshots** (every 20s) under:
     - (a) **Baseline local Wi-Fi / LAN** (`Auto` profile)
     - (b) **Cinema profile** during motion tab share
     - (c) **Simulated throttling** (Chrome DevTools Network / router QoS or distant hotspot — e.g. ~1 Mbps, ~100 ms RTT)
     - (d) **Lite profile** under throttling
  3. Copy exact displayed values: `RTT (ms)`, `Video Jitter (ms)`, `Audio Jitter (ms)`, `Video/Audio Packet Loss (%)`, `Outbound/Inbound Bitrate (kbps)`, `FPS`, `Resolution`, `Frames Dropped`, `Freeze Count`, `Quality Grade`, `Connection Type (host/srflx/relay)`, and `qualityLimitationReason`.
- **Expected Result:** All numbers reflect real `getStats()` deltas (or `—` when unsupported), quality grade transitions smoothly without rapid flapping, and `Lite` visibly lowers bitrate to protect voice.
- **Evidence to Collect:** Filled benchmark table + Diagnostics drawer screenshots for each condition.
- **Pass Criteria:** Zero `NaN`, zero negative values, zero fabricated placeholder numbers, adaptive profile clearly responds to sustained throttling.
- **Fail Criteria:** Frozen metrics, rapid quality oscillation every second, or voice dropping before camera downgrades.
- **Known Limitations:** `availableOutgoingKbps` is primarily Chromium-based; Firefox/Safari may show `—` for certain optional stats.

---

### Test 9 — Flash-and-Beep A/V Synchronization Benchmark
- **Steps:**
  1. Open `http://localhost:5173/sync-test.html` in a separate Chrome tab on the Presenter machine.
  2. Start an active call in Aikya → **Cinema** → share the `sync-test.html` tab with **Share tab audio** enabled.
  3. Click **`Start Calibration (1 Hz Flash + Beep)`** (flashes Cream/Terracotta every second at exact `AudioContext.currentTime` of a 1 kHz 50 ms beep).
  4. Record Presenter screen + Remote screen **side by side** with a phone camera (60 fps or slow-motion 120/240 fps) capturing both audio speakers/outputs for 15–20 seconds (15+ beats).
  5. Open the recording in any video editor (e.g. DaVinci Resolve / CapCut / Audacity+frames) and measure:
     - **A/V Offset on Remote:** `beep timestamp − flash timestamp` (ms; negative = audio early, positive = audio late)
     - **End-to-End Video Latency:** `remote flash − host flash` (ms)
     - **Freezes / Missed flashes:** count out of 15 beats
  6. Repeat **once** comparing **Auto** vs. **Cinema** profile (and optionally once against Google Meet on the same network for honest baseline comparison).
- **Expected Result:** Reproducible measured offset and latency numbers documented honestly — do **not** claim "zero latency" or "better than Google Meet" unless measured data supports it.
- **Evidence to Collect:** Side-by-side recording + 10-beat spreadsheet/table of measured ms offsets (min, median, max, missed beats).
- **Pass Criteria:** Benchmark completed with documented methodology, measured values recorded, zero silent/frozen beats over 15s on healthy LAN.
- **Fail Criteria:** Audio drifts progressively over 20s, frequent skipped flashes, or >500 ms unrecovered offset on healthy LAN.
- **Known Limitations:** `getStats()` cannot directly measure perceptual A/V offset; Bluetooth headphones add ~100–300 ms extra local audio delay (use wired headphones during measurement!).

---

### Test 10 — Real-Inbox Signup, Email Confirmation & Password Reset
- **Steps:**
  1. Open `http://localhost:5173/register` and sign up with a **real email inbox**, valid username, display name, and strong password.
  2. Confirm the UI displays the **"Check your email"** verification notice.
  3. Try logging in **before** clicking the email link → confirm Supabase rejects unconfirmed login.
  4. Open the email inbox, click the confirmation link → verify redirect to `http://localhost:5173/dashboard` and profile auto-created with requested username.
  5. Test **Profile edit** (bio/display name), **Sign out**, and **Sign in** again.
  6. Open `http://localhost:5173/forgot-password`, request reset link, click link in email → confirm redirect to `/reset-password` → set new password → sign in with new password.
  7. *(Optional)* Delete the test account from `/profile` afterward to keep the database clean.
- **Expected Result:** Every real-inbox email arrives, redirects match Supabase URL Configuration, unconfirmed logins blocked, profile persists across logout/login.
- **Evidence to Collect:** Screenshots of verification screen, confirmation redirect, dashboard greeting, and password reset success (redact email address & any links/tokens!).
- **Pass Criteria:** Full signup → confirm → login → profile edit → logout → reset password → login flow completes cleanly with zero errors.
- **Fail Criteria:** Missing redirect URL error, broken profile trigger, or unconfirmed account allowed to sign in.
- **Known Limitations:** Free-tier Supabase default SMTP is strictly rate-limited (~2–3 emails/hour) and may land in Spam — wait before retrying or configure custom SMTP before public launch.

---

### Test 11 — Guest Mode Regression Testing
- **Steps:**
  1. Open an **Incognito/Private** window with **zero** login session.
  2. Open `http://localhost:5173/` → click **Create a room** → copy invite link → join from a second Incognito window.
  3. Verify `Just Talk`, `Cinema`, `Play` (e.g., Tic-Tac-Toe), and `Leave Call` → `Post-Call` work completely without creating an account.
  4. Verify visiting `/dashboard`, `/people`, `/spaces`, `/history`, `/profile` while signed out shows clean guidance with **zero** crashes or console errors.
  5. Verify third Incognito window attempting to join the full 2-person room is rejected cleanly.
- **Expected Result:** 100% of guest calling, screen sharing, and multiplayer features work identically without signing in; zero `401` console errors on guest routes.
- **Evidence to Collect:** Screenshots of Landing guest CTAs, live guest call, room-full message, and clean DevTools console.
- **Pass Criteria:** Full guest lifecycle passes with zero forced registration prompts.
- **Fail Criteria:** Any redirect to `/login` for guest rooms, broken socket join, or third peer bypassing 2-person limit.
- **Known Limitations:** Guest match history and Our Space notes are intentionally not persisted across sessions.

---

### Test 12 — Cross-Browser Compatibility & Responsive Mobile UI
- **Steps:**
  1. Check Landing, Create, Join, Lobby, Room (`Just Talk`, `Cinema`, `Play`), Settings, Diagnostics, Login, Register, Dashboard, Spaces, People, History, and Profile in:
     - **Desktop Chrome** (latest)
     - **Desktop Edge** (latest)
     - **Desktop Firefox** (latest — note WebRTC/screen-audio quirks)
     - **Mobile viewport** (`390×844` + real phone) in **Daylight** and **Moonlight** themes.
  2. Test keyboard navigation (`Tab`, `Enter`, `Space`, `Esc` closing drawers, arrow keys moving floating camera tile).
- **Expected Result:** Consistent typography (`Fraunces` + `Plus Jakarta Sans`), accessible contrast (no unreadable light text on pastel Sage/Blush), no horizontal overflow, smooth scrolling sub-nav on mobile.
- **Evidence to Collect:** Screenshots of any visual bug/overlap/contrast issue across browsers + matrix marking Pass/Partial/Fail per browser.
- **Pass Criteria:** Zero blocking layout breaks, zero horizontal scroll overflow on `390×844`, readable contrast in both themes.
- **Fail Criteria:** Cut-off buttons, trapped modal focus, unreadable text contrast, or crash in Firefox/Safari.
- **Known Limitations:** Safari/Firefox lack full Chromium tab-audio capture options; document honestly in `BROWSER_COMPATIBILITY.md`.

---

## Controlled Dependency-Remediation Plan *(Do NOT Run Yet)*

### Plan A — `zod` v3 → v4 *(Fixes HIGH Prod Advisory `GHSA-mrhx-c7xc-m3w5`)*
1. **Branch / Backup:** Create a dedicated Git branch once Git is initialized (or snapshot `package.json` + `package-lock.json`).
2. **Exact Scope:**
   - Bump `zod` to `^4.6.7` simultaneously in [`shared/package.json`](file:///d:/aikya/shared/package.json), [`server/package.json`](file:///d:/aikya/server/package.json), and [`client/package.json`](file:///d:/aikya/client/package.json) (keeps a single shared Zod version across workspaces).
   - Update deprecated v3 string format calls in [`shared/src/account.ts`](file:///d:/aikya/shared/src/account.ts) (`z.string().uuid()` → `z.uuid()`, `z.string().url()` → `z.url()`), [`server/src/config/env.ts`](file:///d:/aikya/server/src/config/env.ts) (`z.string().url()` → `z.url()`), and [`server/src/routes/accountRoutes.ts`](file:///d:/aikya/server/src/routes/accountRoutes.ts) (`z.string().uuid()` → `z.uuid()`).
   - Leave `z.record(z.string(), z.unknown())` as-is (already uses v4 2-arg signature).
   - Check `z.coerce.number()` & `.pipe()` behavior in `env.ts` with empty string inputs.
3. **Verification Gate:** Run `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`, live `GET /api/persistence/status`, and `npm.cmd audit --omit=dev` (expect **0 prod high/critical advisories**).
4. **Rollback:** Restore prior `package.json` + `package-lock.json` and run `npm.cmd install`.

### Plan B — `vitest` v3 → v5 *(Fixes Dev-Only CRITICAL `tinypool` & MODERATE `@vitest/mocker` Advisories)*
1. **Separate Commit from Zod:** Keep `zod@4` and `vitest@5` in **two separate steps** so any test failure has one clear cause.
2. **Exact Scope:**
   - Bump `vitest` in root [`package.json`](file:///d:/aikya/package.json) only (`devDependencies`).
   - Verify compatibility with Node `v24.11.0` and all 11 test files (all use only `{ describe, expect, it, beforeEach, afterEach, vi }`).
   - Confirm no `vitest.config.*` breaking flags exist (project uses default Vitest discovery).
3. **Verification Gate:** Run `npm.cmd test`, `npm.cmd run typecheck`, and `npm.cmd audit` (expect **0 total high/critical advisories**).
4. **Rollback:** Revert root `package.json` + `package-lock.json` and reinstall.
