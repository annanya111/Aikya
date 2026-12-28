# Aikya — Product Requirements Document (PRD)

**Status:** Phase 0 Updated (Clarified Persistent-Room Architecture) — Pending Approval  
**Product Name:** Aikya (*ऐक्य* — unity, togetherness, oneness)  
**Primary Tagline:** Two worlds. One moment.  
**Secondary Tagline:** Far apart. Closer, always.  
**Brand Philosophy:** Togetherness beyond distance.

---

## 1. Product Vision & Core Model

Aikya is a browser-based, real-time video communication and virtual hangout platform designed for long-distance couples, friends, families, study partners, gaming partners, and remote communities.

The **core product** is a **persistent private video-calling room** shared by two participants via an invitation link. Once connected, their camera and microphone communication remains continuously active while they seamlessly switch between **three integrated experiences inside the same room**:

1. **Just Talk** — Conventional two-person video-calling experience.
2. **Aikya Play** — Genuine, locally rendered, server-authoritative multiplayer games (including flagship **Ludo** and **Chess**). **Never screen sharing.**
3. **Aikya Cinema** — General-purpose multimedia screen sharing with Aikya Sync optimisation.

Switching between experiences **never** disconnects the video call, destroys the WebRTC peer connection, creates another meeting room, or requires users to rejoin.

---

## 2. Core Problem Statement

Existing video conferencing apps force awkward compromises:
- Audio arriving before or after corresponding shared video frames.
- Shared video freezing while audio continues playing.
- High screen-sharing latency and delayed reactions.
- Speech-oriented audio processing degrading shared music/media fidelity.
- Having to screen-share or juggle external apps just to play a board game together.
- Paywalls for longer hangouts and shared activities.

Aikya solves this through **three independent engines** inside one calm room: the **Communication Engine**, the **Media Sharing Engine (Aikya Sync)**, and the **Multiplayer Engine (Aikya Play)**.

---

## 3. Non-Negotiable Scope Boundaries

### In Scope
- Persistent 1:1 private video/voice room (`Aikya Rooms`) with no mandatory registration in MVP.
- Seamless in-room switching between **Just Talk**, **Aikya Play**, and **Aikya Cinema**.
- Native browser screen sharing (`getDisplayMedia`) for supported tabs, windows, or screens + supported tab/system audio.
- Genuine multiplayer games rendered locally on both clients with Socket.io server-authoritative state.
- **Three independent audio sources:** Participant Voice, Shared Multimedia Audio (stereo where supported/negotiated), and optional Game Sound Effects.
- Mode-based Aikya Sync tuning with honest, real `getStats()` diagnostics.
- Calm organic Daylight & Moonlight themes meeting WCAG AA contrast.

### Strictly Out of Scope
- Using screen sharing to simulate multiplayer games or shipping single-player games labelled as multiplayer.
- Building a movie catalogue, hosting/uploading/redistributing video files, or operating an OTT platform.
- Embedding Netflix, Amazon Prime, or other OTT services as native features.
- Bypassing DRM, HDCP, or browser/OS content protection.
- Remote desktop co-play (controlling another user's third-party desktop game from a browser).
- Promising zero latency, perfect A/V sync across all networks, or universal streaming-platform compatibility.
- Paid SDKs/APIs (Agora, Twilio, Zoom SDK, etc.) or mandatory credit card provisioning.

---

## 4. Three Primary Room Experiences

### 4.1 Just Talk
- Live camera feeds (local + remote) and clear low-latency microphone audio.
- Camera/mic toggles, device selection, real-time ephemeral chat.
- Live connection monitoring (derived strictly from real `RTCPeerConnection` + `getStats()`).
- Quick activity/experience switcher (`Aikya Play`, `Aikya Cinema`).

### 4.2 Aikya Play — Native Multiplayer Games
Both participants interact with the **same authoritative game session** rendered locally on each device while remaining visible and audible:
- **Prioritised Game Library:**
  1. Tic-Tac-Toe *(architecture validator)*
  2. Rock Paper Scissors *(simultaneous hidden-commit validator)*
  3. Connect Four *(grid & turn validator)*
  4. **Ludo** *(flagship Aikya multiplayer experience — server-generated dice via `crypto.randomInt`, full rule validation)*
  5. **Chess** *(full legal move validation, check/checkmate/draw)*
  6. Draw and Guess *(real-time stroke sync + turn-based guessing)*
  7. Would You Rather *(synced prompts & choices)*
  8. Truth or Dare *(synced prompts & turn flow)*
- **Future Library:** Carrom, pool, card games, puzzles, cooperative games.
- **Required Multiplayer Session Guarantees:**
  - Unique `gameSessionId` within the active room.
  - Game invitation, accept, decline, and cancel flow.
  - Deterministic player assignment (e.g., seat/colour).
  - Server-authoritative turn management & legal move validation.
  - Server-generated dice/RNG results where applicable (never client-trusted).
  - Monotonic **state versioning** (`version` integer on every snapshot).
  - **Duplicate event protection** (`eventId` idempotency keys + `expectedVersion` check).
  - Authoritative state broadcast & sync to both devices.
  - Reconnection & exact game state restoration.
  - Winner/draw detection, restart & rematch flow.
  - **Separate `Exit Game` and `Leave Call` actions** — exiting returns smoothly to `Just Talk` without disconnecting WebRTC.
- **Game UI & Accessibility:**
  - Game board as primary stage; both live camera feeds remain visible (floating, minimised, or side-by-side layouts).
  - Independent optional game SFX volume control; chat remains accessible.
  - Original game interfaces using Aikya palette + accessible, colour-blind-friendly piece distinctions (shapes/patterns/high-contrast rims).

### 4.3 Aikya Cinema — General-Purpose Multimedia Screen Sharing
- One participant shares a supported tab, application window, or entire screen using `getDisplayMedia()`.
- Remote peer receives shared video + available shared audio while keeping voice/cameras active.
- Clear missing-audio explanation when OS/browser cannot supply shared audio.
- Respects DRM and content rights (no bypass attempts).

---

## 5. Audio Quality Requirements (3 Logical Sources)

| Audio Source | Optimisation Priority | Processing / Controls |
| :--- | :--- | :--- |
| **1. Participant Voice** | Speech clarity, low latency, stability | `echoCancellation`, `noiseSuppression`, `autoGainControl` where appropriate; mic mute + remote voice volume |
| **2. Shared Multimedia Audio** | Fidelity, appropriate bitrate, **stereo where supported & negotiated**, music/ambient preservation, sync with shared video | Disable speech-oriented NS/AGC/EC where supported; shared audio mute + independent volume + optional audio ducking |
| **3. Game Audio (SFX)** | Lightweight, non-intrusive feedback | Local synthesised/open-source SFX; optional toggle + independent game audio volume |

No duplicate audio playback; no acoustic feedback loops; never artificially delay mic audio to match screen-share lag.

---

## 6. Functional Requirements Matrix

| ID | Engine | Requirement | Phase | Priority |
| :--- | :--- | :--- | :--- | :--- |
| FR-01 | Rooms | Create/join persistent private room (CSPRNG ID, TTL, max 2 users, server membership check) | Phase 1 | P0 |
| FR-02 | Comm | Persistent 1:1 WebRTC cam/mic via Perfect Negotiation, independent of experiences | Phase 1 | P0 |
| FR-03 | Media | Separate `camStream` and `screenStream` (screen video + audio grouped together) | Phase 1 | P0 |
| FR-04 | Media | Native `getDisplayMedia()` start/stop, audio detection, source-ended cleanup | Phase 1 | P0 |
| FR-05 | Sync | Real `getStats()` collector + honest metrics (no mocked stats) | Phase 1–2 | P0 |
| FR-06 | Sync | Adaptive modes (`Cinema`, `Gaming`, `Meeting`, `Lite`, `Automatic`) with hysteresis | Phase 2 | P1 |
| FR-07 | Audio | 3 independent audio sources + stereo multimedia preference + optional ducking | Phase 2–4 | P1 |
| FR-08 | UX | Experience switcher (`Just Talk` / `Aikya Play` / `Aikya Cinema`) preserving active call | Phase 3–4 | P0 |
| FR-09 | UI | All 7 pages + Daylight/Moonlight themes + wireframed camera layouts + WCAG AA | Phase 3 | P1 |
| FR-10 | Chat | Ephemeral room chat with timestamps, unread badge, rate limits | Phase 4 | P1 |
| FR-11 | Play | Server-authoritative game engine (`gameSessionId`, invites, versioning, idempotency, reconnect) | Phase 4 | P0 |
| FR-12 | Play | Wave 1 validator games: Tic-Tac-Toe, Rock Paper Scissors, Connect Four | Phase 4 | P1 |
| FR-13 | Play | Wave 2 flagship game: **Ludo** (server-generated dice, full legal rules, rematches) | Phase 4 | P0 |
| FR-14 | Play | Wave 3 games: **Chess**, Draw & Guess, Would You Rather, Truth or Dare | Phase 4 | P1 |
| FR-15 | Future | `Aikya Together` extension slots (whiteboard, Pomodoro, notes, Carrom, pool) | Post-MVP | P2 |

---

## 8. Additional Experience & Arbitration Rules

- **Hide Self Preview vs. Camera Off:** Users can hide their own local preview tile without disabling their outgoing camera stream.
- **Hide Remote Video:** Users can temporarily hide the remote participant's video tile locally without disconnecting audio or WebRTC.
- **Draggable & Resizable Floating Tiles:** During `Aikya Cinema` and `Aikya Play`, camera tiles support pointer dragging and resizing within stage bounds.
- **Single Active Screen-Sharing Presenter:** Only one participant may actively share their screen at a time. Simultaneous share requests are arbitrated atomically on the server (`SCREEN_SHARE_BUSY` returned cleanly to the second requester).
- **Game Invitation Arbitration & Edge Cases:**
  - Every game invitation requires explicit acceptance from the other participant.
  - **Simultaneous invitations:** Server resolves deterministically (first accepted session wins; pending rival invite cancels cleanly with a friendly notice).
  - **Declined invitation:** Returns caller calmly to the previous view with no call interruption.
  - **One participant exits game:** Ends/closes the active game session cleanly for both peers and returns them to `Just Talk` without terminating the video call.
  - **Disconnect mid-game:** Preserves game session during the reconnect grace window (`20s`) so a reconnecting participant restores the exact authoritative state; if grace expires, pauses/closes the game cleanly while keeping the room usable.
- **Clean UI Discipline:** Never display internal game state versions, raw technical IDs, or debug dumps in normal UI. Keep detailed WebRTC `getStats()` strictly inside the optional collapsible **Diagnostics** panel.

## 7. Acceptance Criteria

Aikya is accepted when:
1. Two users join the same private room via invitation link and see/hear each other.
2. Either participant can invite the other to a multiplayer game and play the same session **without screen sharing**.
3. Every valid game move (and Ludo server dice roll) is synchronised across both devices with version/duplicate protection.
4. Both live camera feeds and microphones remain active throughout gameplay, with selectable floating/minimised/side-by-side layouts.
5. Clicking **Exit Game** returns both users to `Just Talk` inside the same active video call.
6. Either participant can launch **Aikya Cinema** screen sharing with supported audio (stereo where supported/negotiated).
7. Participant voice, shared multimedia audio, and game SFX have independent volume/mute controls.
8. Real WebRTC `getStats()` monitor network conditions and screen-sharing quality adapts appropriately with hysteresis.
9. Switching between `Just Talk`, `Aikya Play`, and `Aikya Cinema` never disconnects the existing call or recreates `RTCPeerConnection`.
10. Zero paid APIs or mandatory paid services are introduced.
