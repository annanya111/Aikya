# Aikya Sync Engine — Screen-Sharing Optimisation & A/V Synchronisation Analysis

**Status:** Phase 0 Design & Feasibility Study  
**Implementation Phase:** Raw stats collection in Phase 1; full Aikya Sync Engine in Phase 2

---

## 1. The Four Distinct Problems (Never Conflate Them!)

Users often describe every mismatch as "sync lag," but technically there are **four separate metrics** that must be measured and addressed independently:

| # | Problem | Meaning | Measurable via Browser? |
| :--- | :--- | :--- | :--- |
| 1 | **Shared A/V Synchronisation Offset** | Difference in arrival/playout time between a shared video frame and its corresponding shared audio sample (e.g., flash vs. beep) | Indirectly correlated in `getStats()`; **directly** measurable only with a test signal (flash-and-beep) or hardware capture |
| 2 | **End-to-End Screen-Share Latency** | Delay from host screen render to remote viewer display | Estimated loosely via `RTT / 2 + encode + jitterBufferDelay + decode`; **exact** measurement requires clock-synced test or loopback |
| 3 | **Participant Voice Latency** | One-way conversation delay between speakers | Estimated from audio `RTT / 2` + audio `jitterBufferDelay` |
| 4 | **Host vs. Remote Experience Delta** | Host watches local zero-latency source while remote sees compressed/delayed stream | Inherent to screen sharing; explain honestly in UI |

> **Honesty Principle:** Aikya will never label an estimated network metric (such as `RTT`) as a direct measurement of A/V sync offset.

---

## 2. Audio-Video Synchronisation Feasibility Analysis

### What Native WebRTC Already Gives Us
When `screenVideoTrack` and `screenAudioTrack` are added inside the **same `MediaStream`**:
- Both tracks share a `cname` (Canonical Name) in RTCP Sender Reports (SR).
- Sender Reports pair each track's independent RTP clock with a common NTP wall-clock reference.
- The receiver's native WebRTC `Sync` module aligns playout of audio and video streams using those SR mappings plus its internal jitter buffer.

### Why Drift Still Happens in Real Life
1. **Asymmetric Loss / Congestion:** Video frames are large and bursty; audio packets are tiny and resilient. Under packet loss or bandwidth dips, video stalls or drops keyframes while audio continues smoothly — causing perceived freeze + desync.
2. **CPU Encoder Saturation:** Screen encoding spikes CPU, delaying video capture/encode relative to audio capture timestamps.
3. **Browser Capture Pipeline Quirks:** Tab audio capture vs. compositor video capture can introduce small OS/browser-specific timestamp offsets before WebRTC even receives the frames.
4. **Hardware Output Buffer Differences:** Bluetooth headphones (100–250ms audio sink latency) vs. display refresh timing.

### What Standard Browser APIs Can vs. Cannot Do

| Mechanism | Browser Support | Status in Aikya |
| :--- | :--- | :--- |
| Keeping screen video & audio in one `MediaStream` | All WebRTC browsers | **Standard (Phase 1)** |
| `MediaStreamTrack.contentHint` (`'motion'` vs. `'detail'`) | Chrome/Edge/Firefox (advisory) | **Standard (Phase 2)** |
| `RTCRtpSender.setParameters()` (`maxBitrate`, `maxFramerate`, `scaleResolutionDownBy`, `degradationPreference`) | Widely supported (check fields) | **Standard (Phase 2)** |
| Reducing **camera** bitrate while screen share is active | Standard `setParameters()` | **Standard (Phase 2)** |
| `RTCRtpReceiver.playoutDelayHint` | Chromium-focused (**experimental/non-standard**) | **Experimental flag only (Phase 2)** — feature-detected, off by default until A/B tested |
| Direct RTP timestamp rewriting | **Not available in standard JS** | Out of reach |
| Full manual jitter-buffer algorithm replacement | **Not available in standard JS** | Out of reach |
| Artificially delaying user mic to match screen lag | Possible via Web Audio DelayNode | **Rejected by design** — hurts conversational feel |

---

## 3. Aikya Sync Engine Architecture (Phase 2)

```text
pc.getStats() (every 1500ms, feature-detected)
      │
      ▼
┌─────────────────────────────────────────┐
│            StatsCollector               │
│  Computes deltas: bitrate, fps, loss%,  │
│  freezeRate, avgJitterBufferDelay, RTT  │
└───────────────────┬─────────────────────┘
                    ▼
┌─────────────────────────────────────────┐
│     QualityClassifier + Hysteresis      │
│  Rolling window (4–6s)                  │
│  Fast downgrade (~3s) / Slow upgrade    │
│  (~12–15s) to prevent oscillation       │
└───────────────────┬─────────────────────┘
                    ▼
┌─────────────────────────────────────────┐
│           SyncPolicyEngine              │
│  Applies active mode profile via        │
│  RTCRtpSender.setParameters() &         │
│  contentHint (never fights GCC blindly) │
└─────────────────────────────────────────┘
```

### Tracked Statistics (Feature-Detected)
- **Transport / Candidate Pair:** `currentRoundTripTime`, `availableOutgoingBitrate`, candidate `candidateType` (`host`/`srflx`/`relay`) & protocol (`udp`/`tcp`).
- **Outbound Video (screen & cam):** `bytesSent`, `framesEncoded`, `framesPerSecond`, `frameWidth`/`frameHeight`, `qualityLimitationReason` (`bandwidth`/`cpu`/`none`), `retransmittedPacketsSent`.
- **Inbound Video:** `bytesReceived`, `packetsLost`, `jitter`, `framesDecoded`, `framesDropped`, `freezeCount`, `totalFreezeDuration`, `jitterBufferDelay` / `jitterBufferEmittedCount`.
- **Inbound/Outbound Audio:** `packetsLost`, `jitter`, `jitterBufferDelay` / `jitterBufferEmittedCount`, `audioLevel` where available.

---

## 4. Screen-Sharing Mode Profiles (Initial Tunable Hypotheses)

> These profiles are **configurable optimisation policies**, not guaranteed performance results. Exact thresholds will be calibrated against real Phase 2 benchmarks.

| Mode | `contentHint` | `degradationPreference` | Screen Target (Initial Cap) | Camera Behaviour During Share | Receiver `playoutDelayHint` (Exp.) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Aikya Cinema** | `'motion'` | `'maintain-framerate'` | Up to ~2.5–3.5 Mbps, 30 fps (motion > max res) | Cap camera (~250–350 kbps, 15 fps, scaled down) | Optional experiment (e.g., 0.1–0.2s if A/B proves fewer freezes) |
| **Gaming Mode** | `'motion'` | `'maintain-framerate'` | Low latency priority, ~1.5–3 Mbps, 30–60 fps adaptive | Cap camera (~200–300 kbps) | Unset / minimal |
| **Meeting Mode** | `'detail'` | `'maintain-resolution'` | Sharp text/docs, ~1.2–2 Mbps, 10–15 fps | Balanced (~500–700 kbps, 24–30 fps) | Unset (native) |
| **Aikya Lite** | `'detail'` or `'motion'` | `'balanced'` | ~500–800 kbps, 10–15 fps, downscaled | ~120–180 kbps or optional audio-only prompt | Unset (native) |
| **Automatic** | Dynamic | Dynamic | Switches between Meeting/Cinema/Lite with hysteresis | Adaptive | Off by default |

### Avoiding Conflict With Native Congestion Control (GCC)
- Set **ceiling caps** (`maxBitrate`, `maxFramerate`, `scaleResolutionDownBy`) rather than attempting to force minimum bitrates upward during congestion.
- When `qualityLimitationReason === 'cpu'`, lowering `scaleResolutionDownBy` and `maxFramerate` directly relieves laptop encoder pressure where bitrate alone would fail.
- Always compare every profile adjustment against an **untouched native WebRTC baseline** in Phase 2 testing.

---

## 5. Audio Handling Rules for Screen Sharing
- Explicitly pass `autoGainControl: false, echoCancellation: false, noiseSuppression: false` in `getDisplayMedia({ audio: { ... } })` constraints (where supported) so music and cinema audio are not distorted by speech-denoising DSP.
- Request `channelCount: 2` / stereo Opus negotiation (`stereo=1;sprop-stereo=1`, higher `maxaveragebitrate` in **Aikya Cinema** mode) as **best-effort** — stereo depends on both browser capture and OS audio routing.
- Maintain **three independent audio controls**: Remote Participant Voice, Shared Multimedia Audio, and local Game Audio SFX.
- Never apply speech-oriented noise suppression to shared multimedia audio, and never artificially delay microphone voice audio to match screen-share latency.
- Prevent duplicate output routing so only one audio sink renders each track.
