# Aikya — Phase 4 Multiplayer Gaming & Shared Experiences

**Status:** Implemented — Automated Checks Pending Run below  
**Architecture:** Server-authoritative Socket.io Multiplayer Engine (`server/src/games/`) inside the existing persistent WebRTC room. **Zero screen sharing required.**

---

## 1. Completed Game & Activity Registry (28 Server-Authoritative Adapters)

| Subphase | Implemented Experiences |
| :--- | :--- |
| **4A — Social & Conversation** | Truth or Dare (**216 unique original prompts**, 8 decks, dual mutual adult opt-in/withdrawal), Would You Rather (simultaneous reveal), Never Have I Ever (no-alcohol optional points), Two Truths & a Lie, Deep Talk, How Well Do You Know Me?, Emoji Challenge |
| **4B — Basic Competitive** | Tic-Tac-Toe, Rock Paper Scissors (private commit → reveal, Bo3/Bo5), Connect Four (7×6 gravity), Memory Match (server-shuffled, hidden unrevealed values) |
| **4C — Flagship** | **Ludo** (full 2-player rules, `crypto.randomInt(1, 7)` dice, safe squares, captures + extra turn, 3-sixes forfeit, exact home finish), **Chess** (`chess.js` full legal validation, castling, en passant, promotion, draws, resign), **Draw and Guess** (compact validated strokes, secret word hidden from guesser) |
| **4D — Lightweight Arcade** | Pong (80ms tick), Snake Battle (180ms tick), Traffic Dodge (150ms tick), Mini Racing (100ms tick, desktop + touch controls), Air Hockey (80ms tick), Mini Golf (turn-based authoritative putt) |
| **4E — Aikya Together** | Pomodoro Timer & Study Together (server timestamps), Virtual Coffee, Virtual Date, Shared Whiteboard, Shared Notes *(temporary room-scoped)*, Bucket List *(temporary room-scoped)*, Quizzes (simultaneous reveal + scoring) |

---

## 2. Ludo Rule Variant Documented
- Traditional 52-square ring; Seat 0 starts at ring index `0`, Seat 1 at `26`.
- 4 tokens per player (`-1` yard, `0..50` ring, `51..55` home stretch, `56` finished).
- Server-only `crypto.randomInt(1, 7)` dice rolls.
- Entering yard requires `6`.
- Consecutive **3 sixes forfeit the turn** cleanly without moving.
- Safe squares: `[0, 8, 13, 21, 26, 34, 39, 47]`.
- Capturing an opponent token on a non-safe square sends it back to yard (`-1`) and awards an extra turn.
- Exact roll required to hit `56`; reaching `56` awards an extra turn.
- All 4 tokens at `56` wins immediately.

---

## 3. Adult Content Safety Controls & Limitations
- All 26 `Spicy 18+` prompts are consensual, non-coercive, contain zero dangerous dares, zero harassment, and zero requests for intimate media.
- **Both participants must independently opt in** before `spicy-18` unlocks.
- If **either** participant unchecks consent, the server **immediately** reverts the deck to `friends` and clears any active `spicy-18` card.
- **Honest limitation:** Self-declared 18+ consent is **not** verified age. Keep the `spicy-18` deck disabled or behind compliant age-verification controls before any public release.

---

## 4. New Dependency & Asset Licences
- **`chess.js`** (server workspace only, **BSD-2-Clause**, tiny pure-JS, zero paid APIs) — chosen so chess castling, en passant, promotion, checkmate, and draw conditions are strictly spec-compliant.
- No Phaser.js, no heavy 3D engine, no Redis, no paid gaming APIs added. All arcade games run lightweight server-tick + native HTML/Canvas/SVG.
- All 216+ prompts, emoji puzzles, quizzes, and game visuals are original; synthesized game SFX use native Web Audio API (`gameSfx.ts`).

---

## 5. Temporary Data & Expiry Notice
All Together activities (`Shared Notes`, `Bucket List`, `Shared Whiteboard`), games, and prompts are strictly **in-memory and room-scoped** — they disappear automatically when the room expires or participants leave.

---

## 6. Deferred Manual Real-Device Verification (Phase 5)
- Full two-browser live gameplay walkthrough with real cameras & microphones active during Ludo, Chess, Draw & Guess, and Arcade ticks (check CPU impact on video call quality).
- Touch-device mobile controls for Mini Racing, Pong, Air Hockey, and Draw & Guess.
- Network drop mid-game followed by automatic reconnect snapshot restoration across real Wi-Fi/hotspot switches.
