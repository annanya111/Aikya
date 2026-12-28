# Aikya — Design System & Colour Tokens

**Token File:** [`client/src/styles/tokens.css`](../../client/src/styles/tokens.css)  
**Themes:** **Daylight** (default light) & **Moonlight** (dark)

---

## 1. Colour Palette

### Primary (Dominant Brand Colours)
| Name | Hex | CSS Variable | Role |
| :--- | :--- | :--- | :--- |
| Sage Green | `#A3B899` | `--aikya-sage` | Primary controls, active states, connection indicators, illustrations |
| Blush Pink | `#EBC5CA` | `--aikya-blush` | Secondary actions, soft surfaces, personalisation, highlights |

### Secondary (Warm & Earthy Complements)
| Name | Hex | CSS Variable | Role |
| :--- | :--- | :--- | :--- |
| Dusty Rose | `#B87985` | `--aikya-dusty-rose` | Hover accents, selected activities, delicate illustrations |
| Terracotta | `#C47C60` | `--aikya-terracotta` | Sparingly used focal warmth, gaming accents, unity dot |
| Cream | `#F5EBDD` | `--aikya-cream` | Lobby backgrounds, elevated cards, warm editorial sections |

### Supporting & Neutrals
| Name | Hex | CSS Variable | Role |
| :--- | :--- | :--- | :--- |
| Deep Forest | `#34483C` | `--aikya-forest` | Primary headings, icons, body text (Daylight), button text on pastels |
| Warm Ivory | `#FAF7F2` | `--aikya-ivory` | Main website canvas (Daylight) |
| Dark Cocoa | `#493A35` | `--aikya-cocoa` | Supporting earthy text |
| Muted Sage | `#748D6D` | `--aikya-sage-muted` | Subtle botanical accents & large graphic marks |
| Light Sage | `#DFE5D9` | `--aikya-sage-light` | Tinted sage surfaces, subtle badges |
| Light Blush | `#F4DFE1` | `--aikya-blush-light` | Soft blush callouts & secondary cards |
| White Surface | `#FFFFFF` | `--aikya-white` | Crisp clean inner cards & popovers |
| Secondary Text | `#657267` | `--aikya-secondary-text` | Muted metadata on Ivory/White |
| Secondary Text (Strong) | `#4F5B51` | `--aikya-secondary-text-strong` | Accessibility boost for small body text on Cream |
| Border | `#E9D6CF` | `--aikya-border` | Warm subtle dividers & card strokes |
| Dark Background | `#202D26` | `--aikya-dark-bg` | Moonlight canvas & video stage |

---

## 2. Verified WCAG 2.1 Contrast Ratios

All ratios below were **computed programmatically** during Phase 0:

| Foreground on Background | Ratio | WCAG Grade | Approved Usage |
| :--- | :---: | :---: | :--- |
| Deep Forest `#34483C` on Warm Ivory `#FAF7F2` | **9.19:1** | AAA | Body & headings (Daylight) |
| Deep Forest `#34483C` on Cream `#F5EBDD` | **8.33:1** | AAA | Card body & headings (Daylight) |
| Deep Forest `#34483C` on White `#FFFFFF` | **9.82:1** | AAA | Inputs & modals |
| Deep Forest `#34483C` on Sage Green `#A3B899` | **4.62:1** | AA | **Primary buttons** (never use white text!) |
| Deep Forest `#34483C` on Blush Pink `#EBC5CA` | **6.25:1** | AA | **Secondary buttons & badges** |
| Deep Forest `#34483C` on Light Sage `#DFE5D9` | **7.65:1** | AAA | Chips, pills, status badges |
| Deep Forest `#34483C` on Light Blush `#F4DFE1` | **7.71:1** | AAA | Soft notice banners |
| Dark Cocoa `#493A35` on Warm Ivory `#FAF7F2` | **10.13:1** | AAA | Supporting copy |
| Secondary Text `#657267` on Warm Ivory `#FAF7F2` | **4.73:1** | AA | Captions & secondary labels on Ivory |
| Secondary Text `#657267` on White `#FFFFFF` | **5.05:1** | AA | Helper text on White |
| Secondary Text `#657267` on Cream `#F5EBDD` | **4.29:1** | AA-Large | Avoid for small body text; use `--text-muted-on-cream` (`#4F5B51`) or Dark Cocoa |
| White `#FFFFFF` on Sage Green `#A3B899` | **2.13:1** | **FAIL** | **Prohibited** |
| Cream `#F5EBDD` on Dark Bg `#202D26` | **12.16:1** | AAA | Body & headings (Moonlight) |
| Light Sage `#DFE5D9` on Dark Bg `#202D26` | **11.16:1** | AAA | Supporting copy (Moonlight) |
| Blush Pink `#EBC5CA` on Dark Bg `#202D26` | **9.13:1** | AAA | Accents & labels (Moonlight) |
| Sage Green `#A3B899` on Dark Bg `#202D26` | **6.74:1** | AA | Active controls & indicators (Moonlight) |
| Dark Bg `#202D26` on Sage Green `#A3B899` | **6.74:1** | AA | Primary buttons (Moonlight) |
| Dark Bg `#202D26` on Blush Pink `#EBC5CA` | **9.13:1** | AAA | Secondary buttons (Moonlight) |
| Dusty Rose `#B87985` on Dark Bg `#202D26` | **4.17:1** | AA-Large | Icons, borders, large accents only |
| Terracotta `#C47C60` on Dark Bg `#202D26` | **4.37:1** | AA-Large | Icons, dots, large accents only |

---

## 3. Typography

- **Headings / Editorial Display:** `Fraunces` (weights `400`, `500`, `600` — load only needed weights).
- **Accent / Emotional Highlights:** `Fraunces Italic` (sparingly for taglines and key phrases).
- **UI & Body:** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`).
- **Fallbacks:** Georgia / serif for display; system-ui / Segoe UI / sans-serif for body.

---

## 4. Layout, Radii, Elevation & Motion

- **Radii:** Soft organic cards (`16–32px`), pill buttons (`9999px`), rounded video tiles (`20px`).
- **Elevation:** Soft diffused forest-tinted shadows (`--shadow-soft`, `--shadow-medium`) — avoid harsh black drop shadows and heavy frosted glass blur over active WebRTC video elements.
- **Motion:** Gentle organic easing (`cubic-bezier(0.22, 1, 0.36, 1)`), short micro-interactions (`150–240ms`), zero heavy animations during calls, full `prefers-reduced-motion` override.
- **Prohibited Visuals:** Purple/indigo palettes, neon glows, generic blue SaaS gradients, excessive glassmorphism, excessive heart icons, cluttered corporate dashboards.
