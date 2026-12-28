# Aikya — Phase 2 Sync Engine Verification & Deferred Manual Tests

**Status:** Phase 2 Implemented — Automated Checks Pending Run below  
**Fixture Ready:** [`client/public/sync-test.html`](../../client/public/sync-test.html) (`http://localhost:5173/sync-test.html`)

---

## 1. Phase 2 Modules Implemented (`client/src/services/sync/`)
- `types.ts` — Strongly typed grades, profiles, tiers, recovery phases, adaptation decisions.
- `qualityProfiles.ts` — 5 adaptive preference profiles (`Auto`, `Cinema`, `Gaming`, `Meeting`, `Lite`) with conservative upper-bound caps + camera throttling during screen share.
- `networkQualityClassifier.ts` — EMA-smoothed classifier (`Excellent`, `Good`, `Fair`, `Poor`, `Reconnecting`) with documented thresholds, asymmetric hysteresis (2 downgrade / 6 upgrade samples), and honest `null` fallback.
- `adaptiveQualityController.ts` — Cooldown-guarded `RTCRtpSender.setParameters()` controller (5s downgrade / 12s upgrade cooldown, single-step recovery, graceful rejection handling, zero unnecessary renegotiation).
- `recoveryStateMachine.ts` — Deterministic state machine preserving live WebRTC media during temporary Socket.io drops, bounded ICE restarts (`max=3`) with exponential backoff + jitter, terminal handling for `peer-left` and `expired`.
- `audioDuckingEngine.ts` — Optional Web Audio API RMS speech-activity monitor (`AnalyserNode` intentionally disconnected from destination → zero duplicate playback, zero added voice latency) + smooth `computeDuckGain()` scaling + full `AudioContext.close()` cleanup.
- `sdpHelpers.ts` — Best-effort targeted Opus stereo SDP tuning (`stereo=1;sprop-stereo=1;maxaveragebitrate=...`) strictly for the shared multimedia audio transceiver (`screenAudioMid`), leaving mic speech untouched.
- `syncEngine.ts` — Thin coordinator keeping high-frequency raw `getStats()` snapshots in a local pub/sub stream (so `DiagnosticsPanel` subscribes only while open and `<video>` tiles avoid re-rendering every 1.5s).

---

## 2. Automated Verification Coverage
- `client/tests/networkQualityClassifier.test.ts` — idle/reconnecting states, EMA + asymmetric hysteresis, null/unsupported telemetry fallback.
- `client/tests/adaptiveQualityController.test.ts` — downgrade, cooldown guard, gradual single-step recovery, camera throttling during screen share, graceful `setParameters()` failure, targeted stereo Opus SDP rewriting.
- `client/tests/recoveryStateMachine.test.ts` — signalling drop preserves media, bounded ICE restarts + backoff, terminal `peer-left` & `expired` guards.
- `client/tests/audioAndCleanup.test.ts` — RMS math, ducking gain clamping/mute, `StatsCollector` delta bitrate/loss/jitter-buffer-delay calculation across consecutive samples.
- Existing Phase 1 suites preserved (`schemas.test.ts`, `roomStore.test.ts`, `signaling.test.ts`, `deviceManager.test.ts`).

---

## 3. Deferred Manual Real-Device & Cross-Network Tests (Final Testing Phase)
These have **NOT** been fabricated and remain scheduled for real-device manual testing:
1. Two-browser (Chrome ↔ Edge) live video/audio call with real microphones & speakers (check acoustic echo/feedback).
2. Real **Flash-and-Beep A/V Sync Benchmark** using `http://localhost:5173/sync-test.html` shared via `Aikya Cinema` with *"Share tab audio"* enabled — record host + remote side by side to measure actual A/V offset (ms), end-to-end latency (ms), and motion freezes.
3. Compare `Aikya Cinema` / `Gaming` / `Lite` against untouched WebRTC baseline and Google Meet under controlled throttling (DevTools / `clumsy`: 1.5 Mbps, 800 kbps, +100/+200 ms RTT, 2%/5% packet loss).
4. Verify actual negotiated stereo audio (`channelCount === 2`) across OS/browser combinations.
5. Verify real optional audio ducking with spoken conversation over music/tab audio (check `AudioContext` unlock on autoplay-strict browsers).
6. Verify symmetric NAT / mobile hotspot / restrictive firewall connectivity (STUN-only vs. optional TURN).
7. Verify temporary Wi-Fi toggle / signalling server restart recovery end-to-end.
8. Verify repeated join/leave memory & camera LED release on real hardware.
