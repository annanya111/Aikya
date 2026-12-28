# Aikya — UI Wireframes & Experience Layouts

**Status:** Phase 0 Conceptual Wireframes (Daylight & Moonlight Themes)  
**Design Principle:** One persistent private room shell. The **Communication Engine** stays mounted at all times while only the primary stage swaps between **Just Talk**, **Aikya Play**, and **Aikya Cinema**.

---

## 1. Persistent Room Shell & Experience Switcher

Every active call uses one consistent top bar, central adaptive stage, optional side drawer (Chat / Participants / Sync Diagnostics), and bottom control dock.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Aikya]  Room: "Evening Catchup"    ( Just Talk | Aikya Play | Cinema ) │
│          ● Connected · 42 ms          [Copy Link] [Theme] [Settings]    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│                          ADAPTIVE PRIMARY STAGE                         │
│            (Swaps experience WITHOUT touching RTCPeerConnection)        │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│  (Mic) (Cam) (Share) (Games)  |  (Audio Mixer) (Chat •2)  |  [Leave]    │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Top Experience Switcher:** Segmented pill control using `--aikya-sage` active state (`#34483C` text in Daylight, `#202D26` text in Moonlight).
- **Clear Separation:** `Exit Game` / `Stop Sharing` live inside the active experience toolbar — **never** next to or confused with `Leave Call` (danger pill on far right).

---

## 2. Experience 1 — Just Talk

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Aikya]  ● Live                   ( [Just Talk] | Aikya Play | Cinema ) │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   ┌─────────────────────────────┐   ┌─────────────────────────────┐     │
│   │                             │   │                             │     │
│   │                             │   │         ┌─────────┐         │     │
│   │      Remote Participant     │   │         │   You   │         │     │
│   │        (16:9 / rounded      │   │         │ (local) │         │     │
│   │         organic tile)       │   │         └─────────┘         │     │
│   │                             │   │      (Or equal 50/50 split) │     │
│   │  Ananya · 🔊                │   │  Rohan · 🎤                 │     │
│   └─────────────────────────────┘   └─────────────────────────────┘     │
│                                                                         │
│        Quick Start:  [ Play Ludo ]  [ Share a Screen ]  [ Chat ]        │
├─────────────────────────────────────────────────────────────────────────┤
│  (Mic) (Cam) (Share) (Play)  |  (Voice Vol) (Chat) (Sync)  |  [Leave]   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Experience 2 — Aikya Play (Flagship Ludo + Live Cameras)

> **Never screen sharing:** Both devices render the exact same local SVG/Canvas board driven by authoritative Socket.io snapshots.

### 3A. Game Invitation Banner (Inside Active Call)
```text
┌─────────────────────────────────────────────────────────────────────────┐
│  🎲 Ananya invited you to play Ludo (v1 Session)                        │
│     Your video call will stay connected.       [ Decline ]  [ Accept ]  │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3B. Active Gameplay — Side-by-Side Layout (Default Desktop)
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Aikya]  🎲 Ludo · v14 · Your Turn!          [← Exit Game]   [Leave]    │
├─────────────────────────────────────────────┬───────────────────────────┤
│                                             │ ┌───────────────────────┐ │
│        ┌─────────────────────────┐          │ │  Remote Cam (Ananya)  │ │
│        │   ┌───┐         ┌───┐   │          │ │  ● Speaking   🔊      │ │
│        │   │ S │         │ R │   │          │ └───────────────────────┘ │
│        │   └───┘    ▲    └───┘   │          │ ┌───────────────────────┐ │
│        │      ◄    [★]    ►      │          │ │  Local Cam (You)      │ │
│        │   ┌───┐    ▼    ┌───┐   │          │ └───────────────────────┘ │
│        │   │ T │         │ F │   │          │ Layout: [Side|Float|Min]  │
│        │   └───┘         └───┘   │          ├───────────────────────────┤
│        └─────────────────────────┘          │  Score & Turn Log         │
│                                             │  You (Sage ●)   · 2 home  │
│   [ 🎲 Roll Dice ]  Result: 6 (Server)      │  Ananya (Rose ◆)· 1 home  │
│   Select a highlighted token to move.       │  Game SFX: [====●---] 🔊  │
│                                             │  [ Chat Tab ] [ Rematch ] │
├─────────────────────────────────────────────┴───────────────────────────┤
│  (Mic) (Cam) (Audio Mixer: Voice + Game) (Chat)          [Exit Game]    │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3C. Camera Layout Modes During Gameplay
- **Side-by-Side** *(default desktop)*: Board ~70% left, stacked live cameras + turn/SFX panel ~30% right.
- **Floating PiP**: Board expands full width; draggable rounded camera bubbles sit cleanly in bottom/top corner.
- **Minimised**: Small unobtrusive voice-indicator pills showing both participants' names + mic wave; one-click restore anytime (cameras stay live unless user clicks Cam Off).

### 3D. Accessible Aikya Game Piece Mapping (Ludo Example)
Never rely on colour alone — pair each hue with a distinct icon/shape and high-contrast ring:
- **Player 1 (Sage Green `#A3B899`):** Circle-dot mark (`●`) + Deep Forest rim (`#34483C`).
- **Player 2 (Dusty Rose `#B87985`):** Diamond mark (`◆`) + Cream inner pip (`#F5EBDD`).
- **4-Player Ready (future):** Terracotta (`#C47C60` Triangle `▲`) & Deep Forest (`#34483C` Square `■`).

---

## 4. Experience 3 — Aikya Cinema (General-Purpose Screen Sharing)

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Aikya]  Aikya Cinema · [Mode: Cinema ▾]   [Stop Sharing]   [Leave]     │
├─────────────────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │                                                                     │ │
│ │                 SHARED SCREEN / TAB / WINDOW STAGE                  │ │
│ │               (Full 16:9 priority, zero blur overlay)               │ │
│ │                                                                     │ │
│ │  [ⓘ Shared audio unavailable — tip banner only if 0 audio tracks]   │ │
│ │                                                ┌─────────────────┐  │ │
│ │                                                │ Ananya │ You    │  │ │
│ │                                                │ (hideable PiP)  │  │ │
│ │                                                └─────────────────┘  │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
│  Sync Status: Direct P2P · 1080p @ 30fps · RTT 38ms · Stereo Audio      │
├─────────────────────────────────────────────────────────────────────────┤
│  (Mic) (Cam) (Hide Cams) (Fullscreen) (3-Source Audio Mixer) | [Leave]  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Independent 3-Source Audio Mixer Popover
```text
┌────────────────────────────────────┐
│  Audio Controls                    │
│  Remote Voice     [=======●--] 85% │
│  Shared Media     [====●-----] 50% │
│  Game Effects     [===●------] 35% │
│  [✓] Duck shared audio while       │
│      someone speaks                │
│  [ ] Mute shared audio             │
└────────────────────────────────────┘
```

---

## 5. Mobile Responsive Adaptation (`< 768px`)

- **Just Talk:** Vertical stacked full-bleed rounded video tiles + thumb-friendly bottom dock.
- **Aikya Play:** Board fills top square viewport; compact dual camera strip sits directly above board (or collapsible pill); dice/action bar stays reachable by thumb.
- **Aikya Cinema (Viewer):** Shared screen pinned top (landscape fullscreen friendly); cameras tucked below; if user taps "Share Screen" on an unsupported mobile browser, show an honest explanation banner instead of a broken button.
