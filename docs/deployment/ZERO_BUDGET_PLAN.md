# Aikya — Zero-Budget Infrastructure Plan (₹0 Initial Budget)

**Constraint:** Strict ₹0 initial development and testing budget. No mandatory credit card, no paid SDKs (Agora/Twilio/Zoom SDK), no auto-provisioned billable resources.

---

## 1. Cost Breakdown by Layer (Phase 0 – Initial MVP)

| Layer | Solution | Cost | Mandatory Card? | Free-Tier Constraints to Verify Before Deploy |
| :--- | :--- | :---: | :---: | :--- |
| **Source Control** | GitHub (public or private repo) | ₹0 | No | Standard free-tier storage/actions limits |
| **Frontend Hosting** | Vercel Hobby (or Cloudflare Pages / Netlify free) | ₹0 | No | Verify non-commercial Hobby terms, bandwidth limits, SPA rewrite rules |
| **Backend Signalling** | Render Free Web Service (Node.js + Socket.io WebSockets) | ₹0 | No | Spins down after inactivity (~15 min), cold-start delay (30–60s+), monthly runtime hours |
| **Media Transport** | Native P2P WebRTC | ₹0 | No | Direct peer bandwidth; no SFU |
| **STUN Servers** | Public Google STUN (`stun.l.google.com:19302`) | ₹0 | No | Best-effort community resource, **no uptime SLA** |
| **Optional TURN Relay** | Unset during Phase 1 local/home tests; evaluate free-tier quota relays only if needed | ₹0 (dev) | Check per provider | **Not unlimited.** Strict monthly GB caps; real-world public usage eventually incurs cost |
| **Database** | **None in Phase 1** (in-memory `RoomStore`). Supabase Free only if persistence is approved later | ₹0 | No | Free Supabase projects pause after inactivity |
| **Design, Icons & Fonts** | Custom SVGs (`client/public/brand/`), Lucide React, Google Fonts (`Fraunces`, `Plus Jakarta Sans`) | ₹0 | No | Open-source licences (SIL OFL / ISC) |
| **Testing & Tooling** | Vitest, React Testing Library, Supertest, Chrome/Edge DevTools | ₹0 | No | Local workstation execution |

---

## 2. When Might Money Actually Be Needed? (Documented Thresholds)

We will **not** introduce any billable dependency without explicit user approval. Future costs only arise when scaling beyond initial free testing:

1. **Reliable TURN Relay Traffic:**
   - Needed for the ~15–25% of user pairs behind strict symmetric NATs / campus / corporate firewalls.
   - If 1 hour of relayed 720p video uses ~0.5–1.2 GB per peer, free TURN quotas exhaust quickly during real public traffic.
   - *Free dev alternatives:* Test locally / across home Wi-Fi first; self-host `coturn` on an existing free VM (e.g., Oracle Cloud Always Free *if* already owned — note card verification may apply, so do **not** provision automatically).
2. **Always-On Signalling Server (Zero Cold Starts):**
   - Eliminating Render free-tier sleep delays requires a paid always-on instance or alternative free container tier.
3. **Group Rooms (> 4 Participants) via SFU:**
   - Scaling beyond 1:1 / small mesh requires LiveKit / mediasoup server bandwidth.
4. **Custom Domain Name:**
   - Optional; free provider subdomains (`*.vercel.app`, `*.onrender.com`) work fine for MVP.

---

## 3. Deployment Guardrail
- Do **not** push to GitHub or trigger any deployment until **Phase 5 verification** and **explicit user approval**.
- Re-verify Vercel and Render current free-tier WebSocket/bandwidth policies right before Phase 5 deployment because vendor limits change periodically.
