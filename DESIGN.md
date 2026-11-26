# DESIGN.md — OTSM Event Tracker

## 1. Visual Theme & Atmosphere

**Aesthetic Direction:** Premium Institutional Minimalism  
**Context:** Official visitor registration & analytics system for the *Office du Tourisme de Sainte-Marie (OTSM)* at the *Foire Économique Régionale Analanjirofo 2026* (Fénérive-Est, Madagascar).

The interface balances calm civic authority with warm, understated Malagasy coastal tones: deep forest green paired with warm ivory paper surfaces and restrained warm gold accents. It must feel like bespoke public-institution software crafted by a senior product designer — crisp, fast, legible in bright exhibition hall lighting, and completely free of decorative clutter.

---

## 2. Color Palette & Semantic Tokens

| Token | Hex | Role | Usage Rules |
| --- | --- | --- | --- |
| `--color-forest` | `#123B35` | Primary Brand | Primary CTAs, active selections, key highlights, brand headers |
| `--color-forest-dark` | `#0B2925` | Navigation & Deep Contrast | Admin sidebar background, hover states on primary buttons, dark headers |
| `--color-forest-tint` | `#EEF3F1` | Subtle Active Surface | Background fill for selected cards/pills (`1.5px` `#123B35` border) |
| `--color-gold` | `#C79A52` | Accent | Thin accent rules, decorative dividers, indicator dots, icon accents on dark surfaces. **Never use for small body text on white/ivory** (insufficient contrast). |
| `--color-gold-ink` | `#8A6424` | Accessible Gold Text | Only when warm-gold text tone is needed on light surfaces |
| `--color-ivory` | `#F7F6F1` | App Canvas | General page background for visitor & admin views |
| `--color-surface` | `#FFFFFF` | Elevated Surface | Form panels, data tables, summary blocks, modals |
| `--color-ink` | `#111C1A` | Primary Ink | Headings, primary data values, input text |
| `--color-slate` | `#64748B` | Secondary Ink | Helper labels, timestamps, muted metadata, table headers |
| `--color-border` | `#E7E8E3` | Hairline Divider | `1px` borders on surfaces, inputs, and table rows |
| `--color-success` | `#16845B` | Confirmation | Registration confirmed banner, healthy server status |
| `--color-warning` | `#C28B36` | Warning | Hotspot/network alerts, non-blocking notices |
| `--color-danger` | `#C44747` | Error / Destructive | Validation errors, delete confirmation, critical failures |

---

## 3. Typography & Hierarchy

- **Display / Headings:** `Manrope` (600, 700), tight tracking (`-0.02em`), local bundle via `@fontsource/manrope`.
- **Body / UI / Data:** `Inter` (400, 500, 600), local bundle via `@fontsource/inter`.
- **Zero external font requests:** All font files are served locally from the Node.js application bundle.
- **Tabular Figures:** Apply `font-variant-numeric: tabular-nums` on all KPI numbers, registration counts, dates, times, IDs (`REG-2026-000001`), and table columns.

### Scale
- Page Title (Visitor): `24px` (`1.5rem`), `Manrope 700`, line-height `1.2`
- Page Title (Admin): `22px` (`1.375rem`), `Manrope 700`, line-height `1.25`
- Section Heading: `16px` (`1rem`), `Manrope 600`
- Body / Form Labels: `14px`–`15px`, `Inter 500`
- Helper / Metadata: `12px`–`13px`, `Inter 400`, `#64748B`
- KPI Metric Value: `28px`–`32px`, `Manrope 700`, `tabular-nums`

---

## 4. Layout, Spacing & Surfaces

- **Hairline over Shadow:** Rely on `1px solid #E7E8E3` borders and clear background contrast (`#FFFFFF` on `#F7F6F1`) rather than drop shadows. Reserve subtle shadows solely for modals/drawers.
- **Controlled Radii:**
  - Containers / Panels: `10px` (`rounded-[10px]`)
  - Choice Cards: `10px` (`rounded-[10px]`)
  - Inputs & Buttons: `8px` (`rounded-lg`)
  - Badges / Pills: `6px` (`rounded-md`)
- **Touch Ergonomics (Visitor Mobile-First):**
  - Container max-width: `520px`, centered, `16px`–`20px` horizontal padding.
  - Minimum tap target height: `48px` for all buttons, profile cards, and companion count pills (`56px+` for primary mode cards).
  - Usable one-handed with clear step progression and sticky/accessible primary action.
- **Admin Layout:**
  - Desktop (`lg+`): Fixed `240px` `#0B2925` sidebar + fluid content area (`max-w-[1360px]`) on `#F7F6F1` canvas.
  - Mobile/Tablet: Collapsible top bar with slide-over navigation drawer (never squash a desktop sidebar into mobile).
  - Group related metrics inside unified multi-column grid panels with internal `1px` dividers instead of wrapping every single element in isolated cards.

---

## 5. Component States & Anti-AI-Slop Rules

### Mandatory Rules
1. **No decorative gradients:** No purple, blue, or multi-stop gradients anywhere.
2. **No glassmorphism:** Solid `#FFFFFF` or `#F7F6F1` surfaces only.
3. **No emojis as UI icons:** Always use `lucide-react` strokes (`1.75px` stroke width).
4. **No inflated hero typography or marketing slogans:** Copy is direct, institutional, and concise in French.
5. **No fake data or placeholder metrics:** Every stat, chart point, and status indicator reflects live server JSON data.
6. **Accessible contrast & states:**
   - Focus ring: `2px solid #123B35` with `2px` offset.
   - Selected choice card: `1.5px solid #123B35`, background `#EEF3F1`, explicit check indicator.
   - Error input: `1.5px solid #C44747` with concise inline French explanation directly beneath.
   - Loading: Clean neutral `#EBEAE4` skeleton blocks — no flashy shimmer waves.
   - Empty states: Neutral icon, plain factual sentence, and direct next action.

### Unslop Copy Guidelines
- **Do:** « Comment visitez-vous notre stand ? », « Confirmer mon inscription », « Aucune inscription enregistrée pour cette journée. »
- **Don't:** « Bienvenue dans une expérience digitale unique ! », « Découvrez la magie de Sainte-Marie ! », corporate jargon, or filler subtitles.
