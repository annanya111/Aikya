# Aikya

> **Two worlds. One moment.**  
> *Far apart. Closer, always.*

**Aikya** (from the Sanskrit *ऐक्य* — unity, togetherness, and oneness) is a browser-based, real-time video communication and virtual hangout platform designed for long-distance couples, friends, families, study partners, gaming partners, and remote communities.

It combines the familiarity of Google Meet with multimedia-aware screen sharing (**Aikya Sync**), calm organic design (**Daylight** & **Moonlight** themes), and genuine locally rendered multiplayer games (**Aikya Play**, including flagship **Ludo** & **Chess**) inside **one persistent private video-calling room** — built under a strict **₹0 initial development budget** using native WebRTC, open-source tooling, and free-tier hosting.

Three experiences live inside the same active room without ever disconnecting the video call: **Just Talk**, **Aikya Play** (never screen sharing), and **Aikya Cinema** (general-purpose multimedia screen sharing).

> **Project Status:** **Phase 0 Complete — Planning, Branding, Wireframes & Feasibility.**  
> Application code has **not** started yet. Explicit approval is required before beginning Phase 1.

---

## Feature Naming System

| Name | Meaning | Status |
| :--- | :--- | :--- |
| **Aikya Rooms** | Persistent private 1:1 video & voice meeting rooms | Planned (Phase 1) |
| **Just Talk** | Conventional live camera, voice & chat experience | Planned (Phase 1 / 3) |
| **Aikya Sync** | Intelligent screen-sharing optimisation & monitoring engine | Planned (Phase 2) |
| **Aikya Cinema** | General-purpose multimedia screen sharing (+ best-effort stereo audio) | Planned (Phase 1–2) |
| **Aikya Lite** | Low-bandwidth & unstable-network optimisation profile | Planned (Phase 2) |
| **Aikya Play** | Native server-authoritative multiplayer games (incl. flagship **Ludo** & **Chess**) | Planned (Phase 4) |
| **Aikya Together** | Future collaborative activities (whiteboard, Pomodoro, notes) | Future Roadmap |
| **Daylight** | Warm ivory, sage green & blush pink light theme | Design Tokens Ready (Phase 0) |
| **Moonlight** | Deep forest, muted sage & cream dark theme | Design Tokens Ready (Phase 0) |

---

## What Aikya Is (and Is Not)

- **Is:** A general-purpose real-time video/voice communication platform using native browser WebRTC and `getDisplayMedia()` for user-initiated screen sharing and lightweight multiplayer activities.
- **Is not:** A movie streaming website, OTT platform, media host, DRM bypass tool, or remote desktop game control service.

---

## Documentation Map

### Product, Planning & Risk
- [Product Requirements Document](docs/PRODUCT_REQUIREMENTS.md)
- [Development Roadmap & Phase 1 Plan](docs/DEVELOPMENT_ROADMAP.md)
- [Development Progress Checklist](docs/DEVELOPMENT_PROGRESS.md)
- [Technical Risks Register](docs/TECHNICAL_RISKS.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
- [Browser Compatibility Assessment](docs/BROWSER_COMPATIBILITY.md)
- [Security & Privacy Guidelines](docs/SECURITY_GUIDELINES.md)
- [Project Skills Audit](docs/SKILLS_AUDIT.md)

### Architecture & Media Engineering
- [System Architecture & Project Structure](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [WebRTC Communication Architecture](docs/architecture/WEBRTC_ARCHITECTURE.md)
- [Aikya Sync Engine & A/V Synchronisation Analysis](docs/architecture/AIKYA_SYNC_ENGINE.md)

### Brand & Design
- [Brand Guidelines](docs/branding/BRAND_GUIDELINES.md)
- [Design System & Colour Tokens](docs/branding/DESIGN_SYSTEM.md)
- [UI Wireframes & Experience Layouts](docs/branding/UI_WIREFRAMES.md)
- Brand assets: [`client/public/brand/`](client/public/brand/)
- CSS design tokens: [`client/src/styles/tokens.css`](client/src/styles/tokens.css)

### Testing & Deployment
- [Testing Strategy & A/V Sync Methodology](docs/testing/TESTING_STRATEGY.md)
- [Zero-Budget Infrastructure Plan](docs/deployment/ZERO_BUDGET_PLAN.md)

---

## Environment Snapshot (Phase 0 Verification)

| Tool | Observed Version / Status |
| :--- | :--- |
| Workspace Path | `D:\aikya` (confirmed empty prior to Phase 0) |
| Node.js | `v24.11.0` |
| npm | `11.6.1` (use `npm.cmd` in Windows PowerShell; `npm.ps1` is blocked by ExecutionPolicy) |
| Git | `2.51.2.windows.1` (repository not yet initialised) |
| PowerShell | `5.1.26100.9818` |
| Installed Browsers | Google Chrome, Microsoft Edge (desktop Chromium ready for WebRTC testing) |
| `pnpm` | Not installed (using npm workspaces in Phase 1) |

---

## Brand Identity Note

The official product name is **Aikya** (replacing any earlier draft references to Nearli throughout documentation, tokens, and brand assets). No external brand assets or copyrighted stock graphics are used.
