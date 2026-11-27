# DESIGN.md — OTSM Event Tracker (Identité Officielle)

## 1. Visual Theme & Atmosphere

**Aesthetic Direction:** Modern Coastal Institutional Editorial  
**Context:** Official visitor registration & analytics platform for the *Office du Tourisme de Sainte-Marie (OTSM)* at the *Foire Économique Régionale Analanjirofo 2026* (Fénérive-Est, Madagascar).

Derived directly from the official OTSM emblem (sunset amber sun, obsidian silhouettes of palm, pirate ship, and breaching humpback whale, expressive *Sainte-Marie* brush script, and clean geometric *MADAGASCAR* tracking), the interface pairs luminous Sunset Amber (`#E68415` / `#F4B41A`) and crisp Obsidian (`#111214`) on warm Coastal Sand (`#FAF8F4`) paper surfaces.

---

## 2. Color Palette & Semantic Tokens

| Token | Hex | Role | Usage Rules |
| --- | --- | --- | --- |
| `--color-brand` | `#E68415` | Sunset Amber | Active borders, progress bars, chart accents, selected states, icon highlights |
| `--color-brand-dark` | `#C2690A` | Deep Amber | Hover states on amber accents |
| `--color-brand-ink` | `#9E5306` | Accessible Amber Text | Small amber labels/text on `#FFFFFF` or `#FAF8F4` |
| `--color-brand-tint` | `#FFF4E3` | Sun-Washed Tint | Selected choice card fills, subtle highlight tiles |
| `--color-sun` | `#F4B41A` | Golden Sun | Top brand stripe, subtle highlights on dark Obsidian surfaces |
| `--color-obsidian` | `#111214` | Primary Silhouette Ink | Primary buttons, headings, admin sidebar, QR code dark modules |
| `--color-ivory` | `#FAF8F4` | Warm Sand Canvas | General page canvas |
| `--color-surface` | `#FFFFFF` | Elevated Surface | Cards, forms, modals, data tables |
| `--color-slate` | `#5C6068` | Secondary Ink | Subtitles, metadata, table headers |
| `--color-border` | `#E8E2D7` | Warm Hairline Divider | `1px` borders on surfaces, inputs, rows |
| `--color-success` | `#15805A` | Confirmation | Confirmed registrations, healthy system |
| `--color-warning` | `#D97706` | Warning | Non-blocking notices |
| `--color-danger` | `#C43E3E` | Error / Destructive | Validation errors, delete confirmations |

---

## 3. Typography & Hierarchy

- **Display / Headings:** `Plus Jakarta Sans` (600, 700, 800), tight tracking (`-0.02em`), local bundle via `@fontsource/plus-jakarta-sans`.
- **Body / UI / Data:** `Inter` (400, 500, 600), local bundle via `@fontsource/inter`.
- **Signature Accent:** `Caveat` (700), local bundle via `@fontsource/caveat`, used sparingly for coastal *Sainte-Marie* accents.
- **Tabular Figures:** `tabular-nums` on all KPIs, dates, IDs (`REG-2026-000001`), and counts.
