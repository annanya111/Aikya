# Aikya — Known Limitations (Honest Technical Baseline)

**Last Updated:** 2026-12-19 (Phase 0 — Pre-Implementation)

This document tracks limitations that **cannot** be eliminated solely by frontend/application-level optimisation, alongside current MVP constraints.

---

## 1. Fundamental WebRTC & Browser Limitations

1. **Zero Latency Is Physically Impossible:** Speed-of-light propagation, capture buffers, encoding/decoding, jitter buffers, and OS audio mixing impose irreducible end-to-end latency.
2. **No Direct Standard API for RTP Timestamps or Full Jitter Buffer Control:** Standard browser JavaScript cannot manually rewrite RTP timestamps, force arbitrary RTCP Sender Reports, or fully control internal receiver jitter-buffer algorithms. Synchronisation relies on native WebRTC RTP/RTCP mechanisms and limited hints (e.g., non-standard/experimental `playoutDelayHint` in Chromium).
3. **DRM / Protected Content Cannot Be Captured:** Hardware- or OS-enforced DRM (Widevine/FairPlay/PlayReady/HDCP) intentionally yields black frames or muted audio during `getDisplayMedia()`. Aikya respects these protections completely.
4. **System / Tab Audio Capture Varies by Browser & OS:**
   - Desktop Chromium (Chrome/Edge) supports tab audio reliably across platforms and system audio primarily on Windows (and limited/newer macOS versions).
   - Firefox and Safari do **not** offer consistent system/tab audio sharing across all OS versions.
   - Mobile browsers (iOS Safari, Android Chrome) generally do not support `getDisplayMedia()` or shared system audio.
5. **No Remote Desktop Game Co-Play:** A standard browser cannot inject mouse/keyboard events into another participant's third-party desktop game. `Aikya Play` covers integrated browser-native multiplayer games only.
6. **Hardware Encoder & CPU Constraints:** Software VP8/VP9/AV1 encoding of high-motion 1080p60 screen shares can saturate older laptops, causing frame drops regardless of network speed.

---

## 2. Networking & Zero-Budget Infrastructure Limitations

1. **STUN Alone Cannot Traverse Every Network:** Peers behind strict symmetric NATs, restrictive university/office firewalls, or certain carrier-grade mobile NATs cannot establish direct peer-to-peer connectivity without a TURN relay server.
2. **Reliable TURN Relay Has Real Operational Cost:** Public free TURN relays have strict quotas, privacy trade-offs, and no uptime SLA. Large-scale public usage requires self-hosted `coturn` or a paid TURN provider (explicit approval required).
3. **Free-Tier Hosting Limits:** Free backend services (e.g., Render) typically spin down after inactivity, causing temporary cold-start delays on room creation or signalling reconnects, and impose monthly bandwidth/runtime caps.
4. **Mesh P2P Does Not Scale to Large Groups:** Initial architecture caps rooms at **2 participants** (pure 1:1 P2P). Larger rooms (4+) would eventually degrade client uplink/CPU and require an SFU (Selective Forwarding Unit) — out of scope for zero-budget MVP.

---

## 3. Privacy & Security Honesty Notes

1. **Peer IP Exposure in Direct P2P:** Standard direct WebRTC ICE negotiation exposes participants' IP addresses to each other unless traffic is relayed via TURN (`iceTransportPolicy: 'relay'`).
2. **Signalling Server Sees Metadata:** While media flows encrypted directly via DTLS-SRTP between peers, the signalling server observes room IDs, display names, connection timestamps, and SDP/ICE negotiation messages (and relays game/chat events during MVP).
3. **True End-to-End Application-Level Key Verification Not Yet Implemented:** DTLS-SRTP encrypts media in transit between peers (not decrypted by the signalling server), but custom application-layer Insertable Streams / E2EE key verification is not part of Phase 1–2 MVP.

---

## 4. Current Phase 0 Status Limits
- No runnable client/server code exists yet.
- No live WebRTC, sync, or comparative Google Meet benchmark measurements exist yet (zero fabricated numbers).
- Wordmark SVGs reference `'Fraunces'` webfont with `'Georgia'` serif fallback; final print/vector outlining is optional for later phases.
- Raster PNG icons were generated via a custom pure-Node.js supersampling vector rasterizer (since Python/Sharp/headless Chromium were blocked or unavailable in the local sandbox). They are clean and valid PNGs ready for web/PWA use.
