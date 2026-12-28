# Aikya — System Architecture & Project Structure

**Status:** Phase 0 Updated (Three Independent Engines) — Pending Approval

---

## 1. Architectural Overview — Three Independent Engines

Aikya is built as a **single persistent private room** hosting **three decoupled functional engines** inside a clean npm-workspaces monorepo (`client`, `server`, `shared`) — with zero microservices, no Redis, no paid SDKs, and no mandatory database during the MVP.

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                   Browser Client (Persistent Room Shell)                   │
│             Experiences: [ Just Talk ]  [ Aikya Play ]  [ Aikya Cinema ]   │
│                                                                            │
│  ┌──────────────────────┐ ┌─────────────────────────┐ ┌──────────────────┐ │
│  │ 1. Communication     │ │ 2. Media Sharing Engine │ │ 3. Multiplayer   │ │
│  │    Engine            │ │    (Aikya Sync)         │ │    Engine        │ │
│  │                      │ │                         │ │                  │ │
│  │ • Persistent WebRTC  │ │ • getDisplayMedia()     │ │ • Local Game UI  │ │
│  │   cam + mic stream   │ │ • Separate screenStream │ │ • Socket.io sync │ │
│  │ • Perfect Negotiation│ │ • Stereo media audio    │ │ • Versioned state│ │
│  │ • Always active      │ │ • getStats() + modes    │ │ • Game SFX audio │ │
│  └──────────┬───────────┘ └────────────┬────────────┘ └────────┬─────────┘ │
└─────────────┼──────────────────────────┼───────────────────────┼───────────┘
              │ Direct P2P (DTLS-SRTP)   │ Direct P2P (same PC,  │ Socket.io
              │ camStream (speech DSP)   │ distinct screenStream)│ (Signalling,
              │                          │                       │  Presence,
              ▼                          ▼                       │  Authoritative
   ┌──────────────────────────────────────────┐                  │  Games, Chat)
   │             Peer Browser 2               │                  │
   └──────────────────────────────────────────┘                  ▼
                                                    ┌────────────────────────┐
                                                    │ Node + Express + TS    │
                                                    │ Socket.io + Zod        │
                                                    │ • RoomStore (in-mem)   │
                                                    │ • GameSessionManager   │
                                                    │   (authoritative RNG,  │
                                                    │    versioning, dedupe) │
                                                    │ (NO raw media ever)    │
                                                    └────────────────────────┘
```

### Engine Independence Contract
1. **Communication Engine** (`CallProvider` + `PeerManager` + `DeviceManager`):
   - Lives at the room-shell root above all experience views.
   - Manages `camStream` (camera video + speech-processed mic audio) and `RTCPeerConnection` lifecycle.
   - **Must never** be imported as owned lifecycle state inside any game or screen-sharing component.
2. **Media Sharing Engine** (`ScreenShareManager` + `AikyaSyncEngine`):
   - Attaches/detaches `screenStream` (display video + optional high-fidelity stereo multimedia audio) onto the **existing** `RTCPeerConnection` via Perfect Negotiation.
   - Stopping `Aikya Cinema` cleanly removes screen tracks without interrupting `camStream`.
3. **Multiplayer Engine** (`GameClientService` on client + `GameSessionManager` on server):
   - Operates strictly over **Socket.io** with **server-authoritative state**.
   - Renders interactive boards locally on both devices — **zero screen sharing, zero WebRTC renegotiation**.
   - Clicking `Exit Game` disposes only the game view/session; `camStream` and `RTCPeerConnection` keep running uninterrupted.

---

## 2. Authoritative Multiplayer Engine Protocol (Aikya Play)

Every game inside `Aikya Play` implements a uniform `GameDefinition<TState, TMove, TPublicState>` contract on the server:

### Session & Integrity Mechanisms
- **Unique `gameSessionId`:** Scoped to the active `roomId` (`crypto.randomBytes(8).toString('base64url')`).
- **Invitation Lifecycle:** `game:invite` → `game:accept` / `game:decline` / `game:cancel` → `game:started`.
- **Deterministic Player Assignment:** Server maps `participantId` → seat/colour (e.g., `sage` / `rose`).
- **Server-Generated RNG:** Dice rolls (Ludo) and prompt shuffles (Would You Rather / Truth or Dare) are generated strictly server-side using `crypto.randomInt()` — clients can never spoof a roll.
- **State Versioning (`version`):** Monotonic integer starting at `1`, incremented on every accepted transition. Clients send `expectedVersion` with every move; stale moves are rejected with an authoritative resync snapshot.
- **Duplicate Event Protection:** Every client command includes a unique `eventId`. Server keeps a bounded per-session ring buffer of recently processed `eventId` values to ignore network-retried duplicates safely.
- **Reconnection & Restoration:** Reconnecting sockets re-authenticate membership via `room:join` and immediately receive the latest `game:snapshot` so gameplay resumes seamlessly without losing turn or board state.
- **Separate Exit vs. Leave:** `game:exit` closes the game session cleanly and transitions both room UIs back to `Just Talk` while leaving the WebRTC call alive.

### Three-Source Audio Separation
1. **Participant Voice** (WebRTC `camStream` audio): Speech clarity, low latency, EC/NS/AGC.
2. **Shared Multimedia Audio** (WebRTC `screenStream` audio): Fidelity, appropriate bitrate, stereo preference where supported/negotiated, speech NS disabled.
3. **Game Audio SFX** (local Web Audio / lightweight audio assets): Optional, independent volume slider, zero impact on WebRTC streams.

---

## 3. Proposed Project Structure

```text
D:\aikya\
├── client/
│   ├── public/
│   │   └── brand/                   # Phase 0 complete (8 SVGs + 4 PNGs)
│   ├── src/
│   │   ├── assets/                  # Organic illustrations & optional open-licence game SFX
│   │   ├── components/
│   │   │   ├── ui/                  # Accessible primitives
│   │   │   ├── layout/              # RoomShell, ExperienceSwitcher, AudioMixer
│   │   │   └── brand/               # Logo & botanical marks
│   │   ├── pages/                   # Landing, CreateRoom, JoinRoom, Lobby, Room, PostCall
│   │   ├── features/
│   │   │   ├── rooms/               # Room creation, link copy, invite/approval UI
│   │   │   ├── calls/               # Just Talk stage, camera tiles, PiP/side/min layouts
│   │   │   ├── screen-share/        # Aikya Cinema stage, missing-audio notice
│   │   │   ├── aikya-sync/          # Mode selector, live stats panel, adaptive banners
│   │   │   ├── chat/                # Ephemeral room chat drawer
│   │   │   ├── games/               # Aikya Play shell + lazy-loaded games:
│   │   │   │   ├── tictactoe/       # Wave 1 validator
│   │   │   │   ├── rps/             # Wave 1 validator
│   │   │   │   ├── connect-four/    # Wave 1 validator
│   │   │   │   ├── ludo/            # Wave 2 FLAGSHIP
│   │   │   │   ├── chess/           # Wave 3
│   │   │   │   ├── draw-guess/      # Wave 3
│   │   │   │   └── prompts/         # Would You Rather / Truth or Dare
│   │   │   ├── activities/          # Future Aikya Together extension slots
│   │   │   └── settings/            # Devices, 3-source audio, modes, ducking, theme
│   │   ├── providers/               # Persistent CallProvider, ThemeProvider
│   │   ├── services/
│   │   │   ├── webrtc/              # Communication Engine (PeerManager, Perfect Negotiation)
│   │   │   ├── media/               # Media Sharing Engine (ScreenShareManager, AudioMixer)
│   │   │   ├── network/             # StatsCollector, QualityClassifier, SyncPolicyEngine
│   │   │   ├── games/               # Multiplayer Engine client adapter & SFX controller
│   │   │   └── socket/              # Typed Socket.io client
│   │   ├── stores/                  # Zustand stores (room, call, media, sync, game, chat, theme)
│   │   ├── styles/
│   │   │   └── tokens.css           # Phase 0 complete (Daylight & Moonlight)
│   │   └── utils/
│   └── tests/
├── server/
│   ├── src/
│   │   ├── config/                  # Zod env validation
│   │   ├── controllers/             # REST room controllers
│   │   ├── routes/                  # /api/health, /api/rooms
│   │   ├── middleware/              # CORS, Helmet, rate limiter, error handler
│   │   ├── sockets/                 # Signalling, presence, chat, game event handlers
│   │   ├── rooms/                   # IRoomRepository, InMemoryRoomStore, RoomService
│   │   ├── games/                   # GameSessionManager + RNG + version/dedupe + rule modules
│   │   │   ├── engine/
│   │   │   └── rules/               # tictactoe, rps, connect-four, ludo, chess, draw-guess, prompts
│   │   └── utils/                   # CSPRNG helpers, redacted logger
│   └── tests/
├── shared/
│   ├── types/                       # Room, Signalling, Media, Sync, Chat, Game contracts
│   ├── schemas/                     # Zod runtime validation schemas
│   └── constants/                   # Limits, TTLs, mode presets, game metadata
├── docs/
│   ├── architecture/                # SYSTEM, WEBRTC, AIKYA_SYNC_ENGINE
│   ├── branding/                    # BRAND_GUIDELINES, DESIGN_SYSTEM, UI_WIREFRAMES
│   ├── testing/                     # TESTING_STRATEGY
│   ├── deployment/                  # ZERO_BUDGET_PLAN
│   └── *.md                         # PRD, Roadmap, Progress, Risks, Limitations, Security, Compat
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Feature Feasibility Classification

| Capability | Category | Notes |
| :--- | :--- | :--- |
| Persistent 1:1 audio/video call | Standard Browser API | `getUserMedia()` + `RTCPeerConnection` |
| Native multiplayer games (Ludo, Chess, etc.) | Standard Web + Socket.io | Locally rendered UI + server-authoritative state — zero screen sharing needed |
| Tab/window/screen share (`Aikya Cinema`) | Standard Browser API (Desktop) | `getDisplayMedia()`; limited/absent on mobile |
| Stereo shared multimedia audio | Browser & SDP Dependent | Prefer Opus `stereo=1;sprop-stereo=1` where supported & negotiated; not guaranteed on all browsers/devices |
| Tab/system audio share | Browser & OS Dependent | Strongest on desktop Chromium |
| 3-source independent volume & game SFX | Standard Browser API | Separate output elements / Web Audio `GainNode` |
| Optional audio ducking | Standard Browser API | Web Audio analyser + gentle gain ramp |
| Real network telemetry | Standard Browser API (Partial) | `getStats()` (feature-detected) |
| Receiver `playoutDelayHint` | Experimental / Non-Standard | Chromium-focused, off by default pending A/B test |
| Direct RTP timestamp / jitter buffer control | **Not Possible in Standard JS** | Managed natively by browser WebRTC engine |
| Strict NAT traversal | Additional Infrastructure | Optional TURN relay (`coturn` or provider) |
| DRM / protected OTT capture | **Not Supported / Out of Scope** | Blocked intentionally by DRM/HDCP |
| Remote desktop third-party game co-play | **Not Possible in Browser** | Outside browser security model & MVP scope |
