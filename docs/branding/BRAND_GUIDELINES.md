# Aikya — Brand Guidelines

**Name:** Aikya (*ऐक्य* — Sanskrit for unity, togetherness, and oneness)  
**Primary Tagline:** Two worlds. One moment.  
**Secondary Tagline:** Far apart. Closer, always.  
**Brand Philosophy:** Togetherness beyond distance.

---

## 1. Brand Personality

Aikya sits at the intersection of **organic modernism**, **editorial minimalism**, **earthy warmth**, and **contemporary Indian-inspired grace**. It should feel like a calm, inviting personal room — never corporate meeting software, a dating app, or a neon gaming template.

| We Are | We Are Not |
| :--- | :--- |
| Organic, calming, warm | Cold, clinical, corporate SaaS |
| Refined, editorial, timeless | Cluttered, trendy, neon |
| Inclusive (couples, friends, family, study, gaming) | Overly romantic or dating-app styled |
| Contemporary Indian-inspired character | Literal religious iconography |
| Honest about capabilities | Hyped with fake benchmarks or guarantees |

---

## 2. Logo Symbol Anatomy

The Aikya symbol is an original, custom-drawn scalable vector mark composed of three restrained elements:
1. **Left Ascending Ribbon (Sage Green `#A3B899`):** Represents one world/person rising smoothly toward connection.
2. **Right Ascending Ribbon (Blush Pink `#EBC5CA`):** Mirrors gracefully to form a sculptural organic **A-arch**, curving behind the apex in harmony.
3. **Connecting Wave Bridge (Dusty Rose `#B87985` / Sage sweep):** Weaves across the inner arch like a calm embrace, uniting both sides.
4. **Central Moment Seed (Terracotta `#C47C60`):** Suspended in the upper negative space — representing the single shared moment between two worlds.

Paired wordmark: **`Aikya`** in refined serif (`Fraunces`, medium weight `500`, tight editorial tracking `-0.03em`) punctuated by a subtle Terracotta accent dot echoing the brand seed.

---

## 3. Asset Inventory (`client/public/brand/`)

| File | Purpose | Background | Dimensions |
| :--- | :--- | :--- | :--- |
| `logo-primary.svg` | Default brand lockup with tagline | Transparent (light surfaces) | `360 × 128` |
| `logo-horizontal.svg` | Compact navigation bar lockup | Transparent (light surfaces) | `320 × 96` |
| `logo-stacked.svg` | Vertical lockup for intros, modals, social | Transparent (light surfaces) | `280 × 240` |
| `logo-dark.svg` | Moonlight / dark-surface lockup | Deep Forest dark `#202D26` | `360 × 128` |
| `logo-light.svg` | Framed Daylight card lockup | Warm Ivory `#FAF7F2` | `360 × 128` |
| `logo-monochrome.svg` | Single-ink print, watermark, embossing | Transparent (`#34483C`) | `360 × 128` |
| `brand-symbol.svg` | Standalone square mark | Transparent | `128 × 128` |
| `favicon.svg` | Simplified high-contrast browser tab icon | Deep Forest rounded badge | `64 × 64` |
| `favicon-32.png` | Raster favicon fallback | Transparent badge | `32 × 32` |
| `app-icon-192.png` | PWA manifest icon (maskable-friendly) | Deep Forest `#34483C` | `192 × 192` |
| `app-icon-512.png` | PWA splash / install icon | Deep Forest `#34483C` | `512 × 512` |
| `apple-touch-icon.png` | iOS Home Screen icon | Deep Forest `#34483C` | `180 × 180` |

> **Standalone SVG Note:** Wordmark SVGs reference `'Fraunces'` webfont with `'Georgia'` serif fallback so they render elegantly everywhere without bundling heavy font paths during Phase 0. Symbol-only SVGs and PNG icons are 100% pure geometry with zero font dependency.

---

## 4. Clear Space & Minimum Sizes

- **Clear space:** Maintain padding equal to at least **½ the width of the brand symbol** on all sides.
- **Minimum digital sizes:**
  - Full primary logo with tagline: **180px wide** (hide tagline below 180px).
  - Horizontal lockup: **110px wide**.
  - Standalone symbol (`brand-symbol.svg`): **24 × 24 px**.
  - Simplified favicon (`favicon.svg` / `favicon-32.png`): **16 × 16 px**.

---

## 5. Usage Don'ts
- Do not recolour with purple, indigo, neon, or generic SaaS blue.
- Do not add drop shadows, heavy outlines, or glossy gradients onto the symbol.
- Do not stretch, skew, rotate, or crowd the clear space.
- Do not pair the symbol with generic hearts, camera icons, or infinity loops.
- Do not use low-contrast combinations (e.g., white wordmark on Warm Ivory or Blush Pink).
