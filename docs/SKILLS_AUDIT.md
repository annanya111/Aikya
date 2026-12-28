# Aikya — Comprehensive Workspace & Skills Audit

**Workspace Verified:** `D:\aikya`  
**Audit Date:** 2026-12-19  
**Directory Inspected:** `D:\aikya\.agents\skills\` (**23 skills total**)  
**Scripts Scanned:** All non-test `.py`, `.cjs`, `.js`, `.mjs`, `.sh` files (none executed blindly; zero packages installed).

---

## 1. Executive Summary

- **Total Skills Installed:** **23** (all auto-discovered in the agent's `<skills>` registry, except `interface-review` sets `disable-model-invocation: true`).
- **Safe to Reference (Static Markdown Only):** `webrtc`, `websocket-realtime`, `accessibility`, `frontend-ui-engineering`, `livestream-engineer`, `memory-leak-debugging`, `nodejs-backend-patterns`, `performance-optimization`, `playwright-best-practices`, `playwright-cli`, `playwright-generate-test`, `vercel-react-best-practices`, `web-audio-api`, `slides`, `banner-design`.
- **Scripts Requiring Caution / Do NOT Run Blindly:**
  - `design/scripts/{cip,icon,logo}/generate.py` — **Requires `GEMINI_API_KEY` / `GOOGLE_API_KEY` + `google-genai` SDK** (potential paid API usage — violates ₹0 constraint).
  - `ui-styling/scripts/shadcn_add.py` — Executes `subprocess.run` to install shadcn/ui packages (do not run without explicit approval).
  - `brand/scripts/sync-brand-to-tokens.cjs` — Uses `child_process.execFileSync`.
  - `design-system/scripts/slide-token-validator.py` — Uses `subprocess.run`.
  - `design-system/scripts/fetch-background.py` — Scrapes external sites; also contains `ocean-blue` / `purple` palette defaults incompatible with Aikya.
  - `webrtc-spec/scripts/webrtcdocs.py` — Outbound `urllib.request.urlopen` to fetch W3C/IETF specs (legitimate docs utility, requires `uv`/Python + network).
  - `ui-ux-pro-max/scripts/*.py` — Local Python 3 CSV search engine (no outbound network calls; `urllib.parse` only for validation). Python 3 is unavailable in the sandbox, so use Quick Reference rules directly.
- **Unrelated-Project Reference Found:** `web-audio-api/SKILL.md` is authored for *"JARVIS AI Assistant"* (adapt generic Web Audio principles only — ignore JARVIS-specific framing).
- **Missing Companion Dependencies Found:**
  - `interface-review` references `better-*` / `better-interface` skills not installed here.
  - `playwright-generate-test` requires a **Playwright MCP** server (not installed in this environment).
  - `webrtc-spec` CLI examples require `uv` (not installed in sandbox).

---

## 2. Full 23-Skill Inventory & Phase Categorisation

| # | Skill | Primary Phase(s) | Status / Action | Conflicts & Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `webrtc` | **Phase 1, 2** | Reference only | Conflicts: recommends `replaceTrack()` (breaks simultaneous cam + screen!), LiveKit/mediasoup SFU, recording, and mandatory TURN. Keep Aikya's Perfect Negotiation + separate `screenStream`. |
| 2 | `webrtc-spec` | **Phase 1, 2** | Reference only | Authoritative W3C/RFC lookup (RFC 8866, 8445, 9429, 7587 Opus stereo). Script needs outbound network + `uv`; do not run blindly. |
| 3 | `websocket-realtime` | **Phase 1, 4** | **Active (applied)** | Good Socket.io keepalive, jitter, rate-limit & error-safety rules. Ignore `ioredis` / Redis Pub/Sub and raw `ws` query-token auth; keep server-authoritative state for Aikya Play. |
| 4 | `nodejs-backend-patterns` | **Phase 1, 4, 5** | Reference | Express middleware, validation, clean error handling. Preserve existing `server/src/` layout. |
| 5 | `web-audio-api` | **Phase 2, 4** | Adapt concepts | **Unrelated JARVIS wording** — reuse only generic rules (user gesture unlock, `AudioContext` cleanup, `GainNode`/`AudioWorklet`, optional SFX). |
| 6 | `livestream-engineer` | **Phase 2** | Selective reference | General streaming/WebRTC context; ignore broadcast/HLS/OTT ingest patterns (Aikya is NOT a streaming/OTT platform). |
| 7 | `memory-leak-debugging` | **Phase 2, 5** | Reference | Useful for catching leaked `MediaStream` tracks, Socket.io listeners, intervals, and detached `<video>` refs. |
| 8 | `diagnosing-bugs` | **Phase 1–5** | Reference | Disciplined root-cause loop + secret redaction. Includes unused `hitl-loop.template.sh`. |
| 9 | `performance-optimization` | **Phase 2, 3, 5** | Reference | Useful for bundle size, lazy-loaded games, avoiding frame drops during WebRTC encoding. |
| 10 | `vercel-react-best-practices` | **Phase 3, 4, 5** | Reference | Useful for React 19 re-render isolation around `<video>` tiles & memoized selectors. Ignore Next.js-specific rules (Aikya uses Vite). |
| 11 | `ui-ux-pro-max` | **Phase 3** | **Active (Quick Ref)** | Strong WCAG & dark-mode contrast rules. Ignore Phosphor/Heroicons default (keep `lucide-react`) and GSAP motion snippets. |
| 12 | `accessibility` | **Phase 3, 5** | Reference | WCAG 2.2 compliance checklist; reinforces keyboard nav, focus rings, screen-reader labels, reduced motion. |
| 13 | `frontend-ui-engineering` | **Phase 3** | Reference | Production-quality UI restraint; aligns with Aikya's neutral-first organic design system. |
| 14 | `ui-styling` | **Phase 3** | Caution / skip script | Overlaps with `ui-ux-pro-max` & `frontend-ui-engineering`; **do not** run `shadcn_add.py` (installs extra deps). |
| 15 | `design-system` | **Phase 0, 3** | Caution / overlap | Overlaps with `brand` & `ui-ux-pro-max`. Skip `fetch-background.py` (scraping + purple/blue defaults). |
| 16 | `brand` | **Phase 0, 3** | Caution / overlap | Guidelines already complete in `docs/branding/`. Do not overwrite current temporary placeholder logo. |
| 17 | `design` | **Out of Scope / Later** | **Do NOT run scripts** | `generate.py` scripts require `GEMINI_API_KEY` (violates ₹0 budget) and install deps. |
| 18 | `banner-design` | **Post-MVP / Marketing** | Dormant | Not needed during Phase 1–4 core product work; references API-key visuals. |
| 19 | `slides` | **Out of Scope** | Dormant | Presentation decks only; unrelated to app runtime. |
| 20 | `interface-review` | **Phase 3, 5** | Limited | Has `disable-model-invocation: true` and references missing `better-*` skills. |
| 21 | `playwright-best-practices` | **Phase 1, 5** | **Active (Reference)** | Good patterns for multi-context tests, WebSockets, accessibility, and flaky-test prevention. |
| 22 | `playwright-cli` | **Phase 1, 5** | Reference | CLI automation guide; **requires external Playwright installation** (not added to `package.json`). |
| 23 | `playwright-generate-test` | **Phase 5** | Unavailable | Requires **Playwright MCP** server, which is not connected in this workspace. |

---

## 3. Duplicate / Overlapping Skill Clusters

1. **Design & Styling Cluster (8 skills):** `design`, `brand`, `banner-design`, `design-system`, `slides`, `ui-styling`, `ui-ux-pro-max`, `frontend-ui-engineering` — significant overlap. **Primary source of truth:** Aikya's own `docs/branding/DESIGN_SYSTEM.md` & `client/src/styles/tokens.css`, supplemented only by `ui-ux-pro-max` (Quick Ref), `frontend-ui-engineering`, and `accessibility`.
2. **Playwright Cluster (3 skills):** `playwright-best-practices`, `playwright-cli`, `playwright-generate-test` — companion docs; only `playwright-best-practices` is directly applicable without extra MCP/CLI installs.
3. **WebRTC Cluster (3 skills):** `webrtc`, `webrtc-spec`, `livestream-engineer` — `webrtc-spec` is canonical for RFC/W3C checks; `webrtc` snippets must not override Aikya's Perfect Negotiation + separate `screenStream` architecture.

---

## 4. Phase 1 Refinements Already Applied From This Audit
- Socket.io proxy keepalive tuned (`pingInterval: 25_000`, `pingTimeout: 20_000`) — `server/src/app.ts`
- Reconnect jitter (`randomizationFactor: 0.5`, `reconnectionDelayMax: 15000`) — `client/src/services/socket/signalingClient.ts`
- Socket handler error containment (`runSafe` try/catch wrapper) — `server/src/sockets/registerSignalingHandlers.ts`
- Keyboard move/resize alternatives (`Arrow` / `Shift+Arrow`) — `client/src/components/calls/FloatingCameraTile.tsx`
- Mobile touch targets (`h-11 min-w-[44px]`) & decorative icon `aria-hidden="true"` — `ThemeToggle.tsx`, `HomePage.tsx`, `RoomPage.tsx`
- Logo wordmark terracotta dot rendered inline with `<tspan>` across 6 SVGs *(kept current logo as temporary placeholder per instructions — not redesigned)*.
