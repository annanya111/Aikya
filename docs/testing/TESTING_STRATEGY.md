# Aikya — Testing Strategy & A/V Synchronisation Methodology

**Status:** Phase 0 Updated (3 Engines, Persistent Room & Multiplayer Guarantees) — Zero fabricated results

---

## 1. Automated Testing Pyramid (₹0 Open-Source Tooling)

| Layer | Tools | Scope |
| :--- | :--- | :--- |
| **Unit Tests** | Vitest | RoomStore TTL/capacity/lock, CSPRNG ID uniqueness, Zod schemas, Perfect Negotiation transitions, QualityClassifier hysteresis, Audio ducking math, `GameSessionManager` (`version` guard, `eventId` dedupe, `crypto.randomInt()` dice bounds, invite state machine), and every game rule module (Tic-Tac-Toe, RPS hidden-commit, Connect Four, **Ludo** captures/safe-tiles/exact-home, **Chess** legal moves/checkmate) |
| **Integration Tests** | Vitest + Supertest + `socket.io-client` | REST room endpoints, invalid/expired/full responses, rate limits, CORS rejection, unauthorised socket event rejection, SDP/ICE relay scoping, simultaneous game invite/accept, out-of-order & duplicate move rejection, mid-game disconnect + reconnect snapshot restoration, `game:exit` leaving room active |
| **Component / UI Tests** | React Testing Library | Experience switching (`Just Talk` ↔ `Aikya Play` ↔ `Aikya Cinema`) **never** unmounts/destroys `CallProvider` or `<video>` tracks; Side-by-Side / Floating / Minimised camera layout toggles; independent 3-source audio mixer sliders; separate `Exit Game` vs `Leave Call` buttons; permission & missing-audio banners; keyboard nav |
| **E2E / Real WebRTC Tests** | Manual two-browser matrix (Phase 1+) + optional Playwright Chromium (Phase 5) | Real audio/video exchange, `getDisplayMedia()` start/stop, device switching, ICE restart after network drop, live Ludo match with cameras & voice uninterrupted, repeated join/leave cleanup check |

---

## 2. Clarified Acceptance Verification Checklist (End-to-End)

- [ ] Two users join one private room via link; see and hear each other continuously.
- [ ] Switching `Just Talk` ↔ `Aikya Play` ↔ `Aikya Cinema` preserves the exact same `RTCPeerConnection` instance (verify zero new peer connection IDs / zero media interruptions).
- [ ] Either user invites the other to a game (e.g., Ludo); accept opens identical locally rendered board **without** starting `getDisplayMedia()`.
- [ ] Ludo dice roll comes strictly from server; client cannot submit arbitrary dice value; duplicate/stale moves rejected cleanly with authoritative resync.
- [ ] Cameras remain live and mics remain unmuted/working throughout gameplay across Side-by-Side, Floating PiP, and Minimised layouts.
- [ ] Clicking **Exit Game** closes the board and returns both peers to `Just Talk` inside the same live call.
- [ ] Starting **Aikya Cinema** shares supported tab/window/screen + audio (stereo checked via `getSettings()`/`getStats()` where supported & negotiated).
- [ ] Participant voice, shared multimedia audio, and game SFX adjust independently with zero duplicate playback or feedback.
- [ ] Live `getStats()` reflect real metrics; screen-share quality adapts under throttling with hysteresis.
- [ ] Zero paid APIs or mandatory paid services appear in `package.json` or infra config.

---

## 3. Audio-Video Synchronisation Measurement Methodology (Phase 2 & 5)

Use an **authorised calibration test video** containing high-contrast **visual flash frames** (with visible frame counter) and simultaneous **short audio beep/clap tones** plus continuous motion:

### Independently Measured Metrics
1. **Shared A/V Offset (ms):** Frame-vs-waveform delta captured across host source & remote playback.
2. **End-to-End Screen-Share Latency (ms):** Millisecond clock shown on host vs. remote in one side-by-side recording.
3. **Participant Voice Latency (ms):** Clap test + audio `RTT / 2` + audio `jitterBufferDelay`.
4. **Media Stability (real `getStats()`):** `freezeCount`, `totalFreezeDuration`, `framesDropped`/`framesDecoded`, `packetsLost`, `jitter`, `jitterBufferDelay`, bandwidth recovery time, host CPU usage.

### Comparable Baselines & Scenarios
- Compare **Aikya Cinema / Gaming / Lite** (and experimental `playoutDelayHint` toggled separately) against **(A) Plain native WebRTC** and **(B) Google Meet** under comparable device/browser/network conditions.
- Scenarios: Stable Wi-Fi, reduced bandwidth (1.5 Mbps / 800 kbps), +100/+200 ms RTT, 2%/5% packet loss, jitter bursts, temporary 3–5s disconnect, cross-browser & cross-device pairs.
- **Integrity Rule:** Report raw sample counts, specs, and negative findings honestly. Never fabricate benchmarks or claim superiority without verified measurements.
