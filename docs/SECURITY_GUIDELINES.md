# Aikya — Security & Privacy Guidelines

**Status:** Phase 0 Baseline

---

## 1. Threat Model & Core Protections

| Threat Area | Mitigation |
| :--- | :--- |
| **Room ID guessing / enumeration** | Generate room IDs with `crypto.randomBytes(12).toString('base64url')` (96 bits entropy) — never sequential IDs or `Math.random()`. |
| **Unauthorised signalling or game events** | Validate room membership, participant ID, and socket binding **server-side** on every Socket.io event (`rtc:*`, `chat:*`, `game:*`, `room:lock`). |
| **Malformed input / injection / DoS** | Validate all HTTP bodies/params and Socket.io payloads strictly with **Zod** (`max` lengths, enum checks, SDP/ICE size bounds). |
| **XSS in display names / chat** | Rely on React automatic escaping, forbid `dangerouslySetInnerHTML`, validate/sanitise URLs, apply strict `Content-Security-Policy` headers via Helmet. |
| **Cross-origin abuse (CSRF / WS hijacking)** | Explicit `CLIENT_ORIGIN` allowlist for Express CORS and Socket.io origins — no `*` wildcard in production. |
| **Spam / abusive room creation** | Apply `express-rate-limit` on `/api/rooms` and per-socket token-bucket throttling on chat, signalling, and game moves. |
| **Secret leakage** | Keep credentials strictly in untracked `.env` files. Never commit real secrets. Never embed permanent TURN secrets in Vite `VITE_*` client bundles in production. |
| **Media persistence / accidental capture** | Zero recording by default, zero media uploaded to backend, immediate `.stop()` on all tracks on call leave/unmount. |

---

## 2. Explicit Logging Policy (Never Log)
- Raw audio/video streams or screenshots.
- Private chat message contents.
- Full SDP bodies or private candidate credentials.
- Host tokens, room secrets, or TURN credentials.
- Unnecessary personally identifiable information.

Permitted logs: startup info, anonymised error codes, HTTP status + latency, room count gauges (never room contents).

---

## 3. Honest Privacy Architecture Disclosure
- **Transport Encryption:** WebRTC encrypts all media and data-channel payloads in transit using **DTLS-SRTP**.
- **Signalling Visibility:** The signalling server relays negotiation messages (`offer`/`answer`/`ice-candidate`), room metadata, chat messages, and game state in order to coordinate sessions. Chat and game events are **not** end-to-end encrypted at the application layer during MVP.
- **IP Exposure in Direct P2P:** Standard direct P2P WebRTC reveals participants' IP addresses to each other unless traffic traverses a TURN relay with `iceTransportPolicy: 'relay'`.
- **No Unfounded Claims:** Aikya will never advertise "total anonymity," "military-grade encryption," or "zero metadata" beyond what the code actually enforces.
