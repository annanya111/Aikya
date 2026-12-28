# Aikya — WebRTC Communication Architecture & P2P Connectivity Strategy

**Status:** Phase 0 Updated (3-Source Audio & Engine Separation) — Pending Approval

---

## 1. Persistent Communication Engine Boundary

The **Communication Engine** (`CallProvider` + `PeerManager`) runs independently at the room-shell root:
- Owns `RTCPeerConnection` and `camStream` for the entire lifetime of the user's room visit.
- Experience switches between **Just Talk**, **Aikya Play**, and **Aikya Cinema** mount/unmount view panels *only* — they **never** recreate the peer connection or drop camera/mic tracks.
- Stopping a game (`Exit Game`) or closing a chat drawer makes **zero** WebRTC calls.
- Starting/stopping `Aikya Cinema` screen share attaches/removes only `screenStream` senders via Perfect Negotiation on the existing connection.

---

## 2. Signalling & Negotiation Pattern: Perfect Negotiation

To eliminate offer-collision ("glare") races when users toggle devices or initiate screen sharing simultaneously:
- Server assigns deterministic roles when the second participant joins:
  - **Host / earlier peer:** `polite = false`
  - **Joining guest / later peer:** `polite = true`
- `onnegotiationneeded` drives local offers safely; polite peer rolls back gracefully on collision; impolite peer ignores colliding offers.
- Trickle ICE candidates flow asynchronously over `rtc:ice-candidate` guarded by `ignoreOffer`.

---

## 3. Logical Media Streams & Three-Source Audio Architecture

Aikya strictly separates **two WebRTC `MediaStream`s** plus **one local non-WebRTC audio channel**:

| Source | Transport | Tracks | Optimisation Goal | DSP / Controls |
| :--- | :--- | :--- | :--- | :--- |
| **1. Participant Voice (`camStream`)** | WebRTC P2P | Webcam video + mic audio | Speech clarity, low latency, stability | `echoCancellation: true`, `noiseSuppression: true`, `autoGainControl: true` (user-configurable); mic mute + remote voice volume |
| **2. Shared Multimedia (`screenStream`)** | WebRTC P2P | Screen video + optional shared audio (**grouped in same `MediaStream`** for native RTP/RTCP A/V sync) | Audio fidelity, music/ambient preservation, **stereo where supported & negotiated**, sync with screen video | Capture constraints: `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`; shared mute + independent volume + optional ducking |
| **3. Game Audio SFX** | Local Client Only | Lightweight open-licence / Web Audio tones | Tactile, optional board-game feedback | Independent volume slider + mute toggle; zero impact on WebRTC uplink/bitrate |

### Stereo Multimedia Audio Negotiation (Best-Effort)
- For the `screenStream` audio transceiver, Aikya can inspect/adjust SDP `fmtp` parameters on Opus (e.g., `stereo=1;sprop-stereo=1;maxaveragebitrate=128000` when supported and explicitly negotiated in `Aikya Cinema` mode).
- **Important nuance:** Stereo capture and negotiation depend on both the capturing browser/OS (`getDisplayMedia()` audio track `channelCount`) and the receiving decoder. Aikya treats stereo multimedia audio as **negotiated best-effort**, detects actual channel count where available, and never promises stereo on mono OS capture sources.
- Never apply microphone-style `noiseSuppression` or low-bitrate speech-only settings to `screenStream` audio.

### Stream Identification Over SDP
Peers explicitly announce `{ camStreamId, screenStreamId }` via `rtc:media-state` / `rtc:screen-state` over Socket.io so remote `ontrack` events bind reliably to the right UI element across browsers.

---

## 4. Track Lifecycle, Audio Routing & Feedback Prevention

- **Mute / Cam Off:** `track.enabled = false` (instant, no renegotiation).
- **Device Switch:** `sender.replaceTrack(newTrack)` + `.stop()` old track.
- **Stop Screen Share:** `screenTrack.stop()`, `pc.removeTrack(sender)`, emit `rtc:screen-state`. Bind `track.onended` for browser native "Stop sharing" button.
- **Single-Sink Playback Rule:**
  - Remote camera `<video>` element renders muted; its audio plays once via a dedicated controllable `<audio>` element (or `GainNode`) linked to `remoteVoiceVolume`.
  - Remote screen `<video>` binds its audio once to `sharedMediaVolume` (with optional Web Audio ducking gain ramp when a participant speaks).
  - Local microphone is **never** played back locally.
- **No Artificial Voice Delay:** Participant voice is never delayed to match screen-share lag.

---

## 5. Peer-to-Peer Connectivity & Recovery Strategy

1. **Host candidates (LAN)** → zero cost, lowest latency.
2. **Server-reflexive (`srflx` via STUN)** → configurable via `VITE_STUN_URLS` (Google public STUN in ₹0 dev, no SLA).
3. **Relayed (`relay` via optional TURN)** → configured solely via env vars; for production, issue **short-lived HMAC ephemeral TURN credentials** from the server rather than static client secrets.
4. **ICE Restart & Reconnect:** Wait 4–6s on transient `disconnected`; trigger `pc.restartIce()` on sustained failure. Socket.io reconnects independently without dropping active P2P media and restores authoritative `Aikya Play` game state via `game:snapshot`.
5. **Clean Teardown (on explicit `Leave Call` only):** Stop all tracks (camera LED off immediately), close `RTCPeerConnection`, clear intervals, detach media `srcObject`.

---

## 6. Scalability Beyond MVP
`PeerManager` indexes sessions by `participantId` so moving from 1:1 P2P to small mesh (3–4 peers) or future SFU (5+ peers) does not break UI or experience engines.
