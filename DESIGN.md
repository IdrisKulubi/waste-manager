# DESIGN: Taita Taveta Digital Waste Tool

The design system for the whole app. Every screen, component, chart and PDF follows this file, so the app looks and behaves the same everywhere.

- **Spec:** [`requirements.md`](requirements.md) (§9 dashboards, §11 non-functional, §12.3 data protection)
- **Plan:** [`PROGRESS.md`](PROGRESS.md)
- **Stack:** Next.js 16, Tailwind CSS v4, shadcn/ui (Base UI), Phosphor icons, Recharts, Framer Motion, next-themes
- **Approach:** Apple's interface guidelines (clarity, deference, depth; responsive, interruptible motion), adapted for the web and for **low-end Android phones on mobile data**

If a screen needs something this file does not cover, add it here first, then build it.

---

## Contents

1. [Principles](#1-principles)
2. [Brand and co-branding](#2-brand-and-co-branding)
3. [Color](#3-color)
4. [Typography](#4-typography)
5. [Spacing, layout and radius](#5-spacing-layout-and-radius)
6. [Surfaces, depth and materials](#6-surfaces-depth-and-materials)
7. [Navigation](#7-navigation)
8. [Components](#8-components)
9. [Forms and data entry](#9-forms-and-data-entry)
10. [Data display: numbers, tables, KPIs, charts](#10-data-display)
11. [Feedback and states](#11-feedback-and-states)
12. [Motion](#12-motion)
13. [Icons](#13-icons)
14. [Writing and language](#14-writing-and-language)
15. [Accessibility](#15-accessibility)
16. [Performance budget](#16-performance-budget)
17. [Reports (PDF and Excel)](#17-reports-pdf-and-excel)
18. [Implementation: tokens in `globals.css`](#18-implementation)
19. [Review checklist](#19-review-checklist)

---

## 1. Principles

The app is a **calm, practical tool**. It is used by data clerks on phones at the MRF and dumpsites (often outdoors, on mobile data), and by County officers and the cooperative on PCs. Design for the clerk first.

| Principle | What it means here |
|---|---|
| **Purpose** | Each screen does one job. The entry form records one thing; the dashboard answers "how much?". No decoration that does not help a task. |
| **Clarity** | Numbers are the hero. Big, readable, tabular figures with units. Plain words. One primary action per screen. |
| **Deference** | The interface steps back: white space, neutral surfaces, color used only for meaning (action, status, material). |
| **Familiarity** | The same thing always looks and behaves the same, in the same place. Every record list works like every other record list. |
| **Agency and forgiveness** | Warn, don't block, where the spec allows (duplicates, old dates). Soft delete with a reason, never a surprise. Confirmation dialogs only for destructive actions. |
| **Responsibility** | Member personal data is never shown to roles that may not see it — not even greyed out or blurred. Privacy notices are short and visible. |
| **Craft** | Every spacing, color and timing comes from the tokens below. No one-off values in components. |

**One-sentence test:** *Could a clerk who has had 30 minutes of training record a truck trip on a cheap Android phone in sunlight, in under a minute, without asking anyone?*

---

## 2. Brand and co-branding

The tool belongs to **Taita Taveta County Government**, supported by **GIZ** (through IACL). The palette is built from the **GIZ corporate colors** (taken from giz.de's stylesheet), combined in a way that is our own: GIZ's **petrol** and **lime green** lead, and GIZ's signature **red** is kept for the GIZ logo and for errors only.

| Rule | |
|---|---|
| App name in the header | "Waste Records" (short) / "Taita Taveta Digital Waste Tool" (login page, reports). Final name to confirm with IACL. |
| Logos | County logo on the login page, report headers, and the About screen. GIZ logo **only** as "Supported by" on the login page footer and report footers, following GIZ's co-branding rules. **Logos and permission to use them are an open item: get the files and approval from IACL.** |
| Never | Use the GIZ logo as the app's own logo, recolor it, or put it in the app header. |

---

## 3. Color

### 3.1 Source palette (GIZ corporate colors)

These are the raw GIZ values. Components never use them directly; they use the semantic tokens in 3.2.

| Name | Hex | Used for |
|---|---|---|
| GIZ Petrol | `#146269` | **Primary brand color** |
| GIZ Petrol Light | `#E0EEF3` | Selected rows, primary tint backgrounds |
| GIZ Petrol Lighter | `#BCE3ED` | Hover tints |
| GIZ Green | `#BAE23A` | **Accent**: highlights, "recovered", focus glow in dark mode (always with dark text) |
| GIZ Green Dark | `#94B91B` | Chart color (organic) |
| GIZ Green Darker | `#587C12` | Success text and icons |
| GIZ Green Lighter | `#F2FFC7` | Success backgrounds |
| GIZ Grey Darker | `#153743` | **Ink**: main text color (instead of pure black) |
| GIZ Grey Dark | `#5A7A8B` | Icons, chart color (metals) |
| GIZ Grey | `#AABDC8` | Disabled, dark-mode secondary text |
| GIZ Grey Light | `#D5DDE2` | Borders |
| GIZ Grey Lighter | `#E6EEF0` | Subtle fills, table header |
| GIZ Yellow | `#FDC400` | Warning fill (with dark text) |
| GIZ Yellow Dark | `#DD7913` | "Estimated" marker, chart color (paper) |
| GIZ Yellow Darker | `#A85D0D` | Warning text |
| GIZ Yellow Lighter | `#FFF7D6` | Warning backgrounds |
| GIZ Blue Darker | `#0072AB` | Info, links (large text / icons), chart color (plastics) |
| GIZ Blue Lighter | `#E0F6FE` | Info backgrounds |
| GIZ Violet Dark | `#894AC9` | Chart color (other) |
| GIZ Red | `#C80F0F` | **Errors and destructive actions only**, GIZ logo |
| GIZ Red Dark | `#880000` | Destructive hover |
| GIZ Red Light | `#F1C2C2` | Error backgrounds |

### 3.2 Semantic tokens

Components use these names only (they map onto shadcn's CSS variables, see §18). Values marked *derived* are not GIZ colors; they are tints/shades of GIZ colors made for dark mode or contrast. **Check every pair with a contrast checker when implementing**; targets are in 3.4.

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `background` | `#F4F7F8` *derived* | `#0B1D24` *derived* | Page background (Apple-style grouped background) |
| `card` / `popover` | `#FFFFFF` | `#132A33` *derived* | Surfaces that hold content |
| `foreground` | `#153743` | `#E6EEF0` | Main text |
| `muted` | `#E6EEF0` | `#1B3640` *derived* | Subtle fills, table header, skeletons |
| `muted-foreground` | `#4F6B79` *derived* | `#AABDC8` | Secondary text, labels' hints, units |
| `border` / `input` | `#D5DDE2` | `#2A4753` *derived* | Hairlines, input borders |
| `primary` | `#146269` | `#4FB0B8` *derived* | Main action, active nav, links |
| `primary-foreground` | `#FFFFFF` | `#0B1D24` | Text on primary |
| `secondary` | `#E0EEF3` | `#1B3640` | Secondary buttons, selected chips |
| `secondary-foreground` | `#146269` | `#BCE3ED` | Text on secondary |
| `accent` | `#F2FFC7` | `#2B3A10` *derived* | Hover tint on menu items, "new" highlight |
| `accent-foreground` | `#153743` | `#BAE23A` | |
| `ring` | `#146269` | `#BAE23A` | Focus ring (2 px + 2 px offset) |
| `destructive` | `#C80F0F` | `#F07272` *derived* | Delete, errors |
| `success` | `#587C12` | `#BAE23A` | Saved, approved, weighed |
| `success-bg` | `#F2FFC7` | `#22300B` *derived* | |
| `warning` | `#A85D0D` | `#FDC400` | Duplicate warning, old date, estimated |
| `warning-bg` | `#FFF7D6` | `#3A2C05` *derived* | |
| `info` | `#0072AB` | `#84DCFC` | Tips, neutral notices |
| `info-bg` | `#E0F6FE` | `#0B2C3D` *derived* | |

**Rules**
- **Color means something.** Petrol = action/navigation. Green = good/recovered/weighed. Amber = warning/estimated. Red = error/destructive. Blue = information. Nothing else gets color.
- **Red is never decorative** and never the brand color (it would make every screen look like an error).
- **Never rely on color alone:** status always has an icon or a word too (e.g. amber "Est." badge, not just an amber number).
- **Lime green (`#BAE23A`) and yellow (`#FDC400`) are fills only in light mode**, always with ink text (`#153743`). They fail contrast as text on white.

### 3.3 Domain colors

**Weight method** (used everywhere a weight appears):

| Method | Display |
|---|---|
| Weighed | Plain number. Optional small green check icon in detail views. |
| Estimated | Number followed by an amber **"Est."** badge (`warning` text on `warning-bg`). In charts, estimated parts use a hatched pattern of the same color. |

**Indicators** (dashboards and reports):

| Indicator | Color |
|---|---|
| Received at MRF | Petrol `#146269` |
| Recovered | GIZ Green Darker `#587C12` (light) / `#BAE23A` (dark) |
| Sold / revenue | Blue Darker `#0072AB` |
| Disposed / residual | Grey Dark `#5A7A8B` (not red: disposal is not an error) |
| Payments to members | Violet Dark `#894AC9` |

**Material groups** (charts, badges, legends; order follows `material_category.sort_order`):

| Group | Color | Dark mode |
|---|---|---|
| Organic | `#94B91B` | `#BAE23A` |
| Paper | `#DD7913` | `#FDC400` |
| Plastics | `#0072AB` | `#84DCFC` |
| Glass | `#146269` | `#4FB0B8` |
| Metals | `#5A7A8B` | `#AABDC8` |
| Other (textiles, e-waste, other) | `#894AC9` | `#BC81F2` |
| Residual | `#153743` | `#D5DDE2` |

When a chart shows individual materials of one group (e.g. PET, HDPE, LDPE, PP), use the group color at 100 / 75 / 55 / 40 % opacity, never a new hue.

### 3.4 Contrast targets

- Body text and labels: **≥ 4.5 : 1** (WCAG AA). Aim for 7 : 1 on entry forms (outdoor use).
- Large text (≥ 24 px, or ≥ 19 px bold), icons, input borders, focus rings, chart marks: **≥ 3 : 1**.
- Measured examples (light): ink on white ≈ 12 : 1; petrol on white ≈ 7 : 1; red on white ≈ 6 : 1; green darker on white ≈ 4.9 : 1; yellow darker on white ≈ 4.8 : 1.
- `#0072AB` on white is ≈ 4.3 : 1: use it for icons, chart marks and **large** text only; small links use `primary`.

### 3.5 Light and dark mode

- Both themes ship. **Default: light.** Users can choose Light, Dark or System in the account menu (`next-themes`, class strategy, already installed).
- Dark mode is not inverted light mode: surfaces get **lighter as they rise** (background → card → popover), shadows are replaced by lighter surfaces and hairline borders.
- Theme changes cross-fade (`color`, `background-color`, 200 ms); no flash on load (`suppressHydrationWarning` + `next-themes` script, already in `layout.tsx`).
- Charts and PDFs: charts follow the theme; **PDF and Excel reports are always light**.

---

## 4. Typography

### 4.1 Font

**System font stack** — San Francisco on iPhone/Mac, Roboto on Android, Segoe UI on Windows. Zero download, best rendering on every device, fastest on mobile data.

```css
--font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
             "Helvetica Neue", Arial, "Noto Sans", sans-serif,
             "Apple Color Emoji", "Segoe UI Emoji";
--font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas,
             "Liberation Mono", monospace;
```

- Remove the `Inter` and `Geist_Mono` imports from `src/app/layout.tsx` (`next/font/google`).
- **All numbers use tabular figures** (`font-variant-numeric: tabular-nums`, Tailwind `tabular-nums`) so columns of weights and KES line up. Mono is only for codes (member no., receipt no., IDs).
- `font-optical-sizing: auto` on `html` (San Francisco uses it).

### 4.2 Type scale

Sizes in `rem` so the user's phone text-size setting still works. Tracking tightens as size grows; leading loosens as size shrinks.

| Token | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 2.25rem / 1.1 (36 px) | 700 | -0.022em | KPI tile number |
| `title-1` | 1.75rem / 1.15 (28 px) | 700 | -0.02em | Page title (desktop) |
| `title-2` | 1.375rem / 1.25 (22 px) | 600 | -0.015em | Page title (mobile), section headers |
| `title-3` | 1.125rem / 1.35 (18 px) | 600 | -0.01em | Card titles, dialog titles |
| `body` | 1rem / 1.5 (16 px) | 400 | 0 | Default text, **all inputs** (16 px stops iOS zooming into fields) |
| `body-strong` | 1rem / 1.5 | 600 | 0 | Emphasis, table totals |
| `callout` | 0.9375rem / 1.45 (15 px) | 400 | 0 | Table cells on desktop, list rows |
| `subhead` | 0.875rem / 1.4 (14 px) | 500 | 0.005em | Field labels, tabs, buttons (sm) |
| `footnote` | 0.8125rem / 1.4 (13 px) | 400 | 0.01em | Helper text, chart notes ("data from … to …, X% estimated") |
| `caption` | 0.75rem / 1.35 (12 px) | 500 | 0.02em | Badges, axis labels. **Minimum size anywhere.** |

**Rules**
- Build hierarchy with **weight + size together**. Use only 400, 500, 600, 700.
- One `title` per screen. No all-caps text except badge labels (`caption`, +0.04em tracking).
- Units sit next to numbers in `muted-foreground`, one step smaller: **1,234.50** <sub>kg</sub>.

---

## 5. Spacing, layout and radius

### 5.1 Spacing

A **4 px base grid**. Use Tailwind spacing only (`1` = 4 px). Allowed steps: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16.

| Use | Value |
|---|---|
| Inside a control (icon ↔ text) | 8 px (`gap-2`) |
| Between a label and its input | 6 px (`gap-1.5`) |
| Between form fields | 20 px (`gap-5`) |
| Card padding | 16 px mobile / 24 px desktop (`p-4 md:p-6`) |
| Between cards / sections | 16 px mobile / 24 px desktop |
| Page side margin | 16 px mobile / 24–32 px desktop |

### 5.2 Layout and breakpoints

| Breakpoint | Width | Layout |
|---|---|---|
| Base | 360–639 px | One column. Bottom tab bar. Tables become row cards. |
| `sm` | ≥ 640 px | Wider forms, 2 KPI tiles per row |
| `md` | ≥ 768 px | Tables appear; 3–4 KPI tiles per row |
| `lg` | ≥ 1024 px | Left sidebar replaces the tab bar; dashboard 2-column chart grid |
| `xl` | ≥ 1280 px | Content max width reached |

- Content max width: **1200 px** for dashboards and lists, **560 px** for entry forms (forms are never wider, even on a PC).
- Must work at **360 px with no horizontal scroll** on any screen (requirements §9.3, AT-18).
- Respect phone safe areas: `padding-bottom: env(safe-area-inset-bottom)` on the bottom bar and sticky form actions.

### 5.3 Radius

One base radius, scaled. Set `--radius: 0.75rem` (12 px).

| Element | Radius |
|---|---|
| Badges, checkbox | 6 px (`rounded-sm`) |
| Inputs, buttons, segmented controls | 10 px (`rounded-md`) |
| Cards, popovers, menus | 12 px (`rounded-lg`) |
| Dialogs, bottom sheets (top corners) | 16–20 px (`rounded-xl` / `rounded-2xl`) |
| Avatars, pill chips | full |

Nested corners: inner radius = outer radius − padding (a 12 px card with 4 px padding holds 8 px children).

---

## 6. Surfaces, depth and materials

Depth shows hierarchy. Keep it light: few levels, soft shadows.

| Level | Surface | Light mode | Dark mode |
|---|---|---|---|
| 0 | Page | `background` | `background` |
| 1 | Card, table, form | `card` + 1 px `border` | `card` + 1 px `border` |
| 2 | Sticky header, bottom bar, sticky form actions | Translucent material (below) | Translucent material |
| 3 | Popover, menu, toast | `popover` + shadow-md | `popover` (lighter) + border |
| 4 | Dialog, bottom sheet | `popover` + shadow-lg over a scrim | same, scrim darker |

**Shadows (light mode)** — tinted with ink, never pure black:
```css
--shadow-sm: 0 1px 2px rgb(21 55 67 / 0.06);
--shadow-md: 0 4px 12px rgb(21 55 67 / 0.08), 0 1px 3px rgb(21 55 67 / 0.06);
--shadow-lg: 0 12px 32px rgb(21 55 67 / 0.14), 0 2px 6px rgb(21 55 67 / 0.08);
```

**Translucent material** (header, bottom tab bar, sticky "Save" bar) — content scrolls underneath:
```css
.material-bar {
  background: color-mix(in oklab, var(--card) 78%, transparent);
  backdrop-filter: blur(16px) saturate(160%);
  border-color: color-mix(in oklab, var(--border) 70%, transparent);
}
@media (prefers-reduced-transparency: reduce) {
  .material-bar { background: var(--card); backdrop-filter: none; }
}
```
- Use a hairline border where the bar meets content, not a heavy shadow.
- Never stack a translucent surface on another translucent surface.
- Low-end phones: blur is cheap at this size; do not blur large areas or full-screen backgrounds.

**Scrim** for dialogs and sheets: `rgb(11 29 36 / 0.4)` light, `rgb(0 0 0 / 0.6)` dark.

---

## 7. Navigation

Every screen answers: *Where am I? Where can I go? How do I get back?*

### 7.1 Structure

- **Mobile (< 1024 px):** translucent top bar (page title, back button when deeper than top level, account menu) + **bottom tab bar** with at most **5** items for the user's role. Extra items go in a "More" tab.
- **Desktop (≥ 1024 px):** left **sidebar** (shadcn `sidebar`) grouped by section, collapsible to icons; top bar shows breadcrumbs and the account menu.
- Only items the role may use are shown (ADM-04). Never show a disabled item the user can't access.
- Labels are specific ("Truck trips", "Sales"), not vague ("Home", "Records").

### 7.2 Tab bar per role (mobile)

| Role | Tabs |
|---|---|
| Data clerk | **Record** (new-entry hub) · Trips · Intake · Sorting · More |
| MRF supervisor | Record · Today (site-day, approval) · Dashboard · Lists · More |
| Coop admin | Dashboard · Members · Deliveries · Payments · More |
| County officer | Dashboard · Reports · Records · More |
| Sys admin | Dashboard · Records · Users · Reference · More |
| Viewer | Dashboard · Reports |

The **Record** hub is a grid of large buttons ("Truck trip", "MRF intake", "Member delivery", "Sorting", "Sale", "Disposal"), each with its icon — the fastest way for a clerk to start an entry.

### 7.3 Page anatomy

```
┌───────────────────────────────┐
│ ‹ Back   Page title      (👤) │  translucent top bar
├───────────────────────────────┤
│ Filters / period (chips)      │  sticky under the bar on lists
│                               │
│ Content (cards, list, form)   │
│                               │
├───────────────────────────────┤
│  [ Save truck trip ]          │  sticky action bar (forms)
├───────────────────────────────┤
│  ▣    ▣    ▣    ▣    ▣        │  bottom tab bar
└───────────────────────────────┘
```

---

## 8. Components

Use the existing shadcn/ui components in `src/components/ui/`. Restyle them through the tokens, don't fork them. App-specific components live in `src/components/` (e.g. `weight-input.tsx`, `kpi-tile.tsx`, `record-list.tsx`).

### 8.1 Buttons

| Variant | Look | Use |
|---|---|---|
| `default` (primary) | Petrol fill, white text | **One per screen**: Save, Submit, Approve |
| `secondary` | Petrol-light fill, petrol text | Second action: Add line, Export |
| `outline` | Card fill, border | Neutral: Cancel, Filters |
| `ghost` | No fill | Toolbar and row actions |
| `destructive` | Red fill, white text | Delete (only inside a confirmation dialog) |
| `link` | Petrol text, underline on hover | Inline navigation |

- **Sizes:** default height **48 px** on mobile, 40 px on desktop (`h-12 lg:h-10`); `lg` 56 px for the Record hub tiles. Icon buttons are at least 44 × 44 px.
- Pressed state appears **on press**, not on release: `active:scale-[0.98]` + slightly darker fill, 100 ms.
- Busy state: keep the label, add a spinner, disable double-submit. Never replace the label with only a spinner.
- Primary action on mobile forms sits in the **sticky action bar**, full width.

### 8.2 Cards

`card` surface, 1 px border, 12 px radius, `p-4 md:p-6`. Title (`title-3`) + optional description (`footnote`, muted) + content. No shadows on cards in lists; `shadow-sm` allowed on dashboard tiles.

### 8.3 Badges and chips

- **Status badges** (`caption`, uppercase): Est. (warning), Weighed (success, detail views only), Approved (success), Pending (warning), Paid (success), Deleted (destructive outline), Inactive (muted).
- **Filter chips**: pill shape, outline; selected = `secondary` fill with a check icon.

### 8.4 Dialogs and sheets

- **Mobile:** bottom sheets (`drawer`) for pickers, filters and confirmations; they come up from the bottom and dismiss downwards (swipe or tap the scrim).
- **Desktop:** centered dialogs (`dialog`), max width 480 px.
- **Confirmation dialogs only for destructive or irreversible actions** (soft delete, deactivate user, reopen an approved day). They name the thing and the consequence: "Delete truck trip KBZ 123A, 12/01/2027? It will be removed from all totals. Reason:"
- Duplicate warnings are **not** dialogs; they are inline alerts (see §11).

### 8.5 Tables and lists

- **≥ 768 px:** table (`table`) with a sticky header (`muted` fill, `subhead`), row height 48 px, numbers right-aligned with `tabular-nums`, a **totals row** at the bottom in `body-strong` on `muted`.
- **< 768 px:** each row becomes a **row card**: main line = date + main number (e.g. "12/01 · 4,250 kg Est."), second line = muted details (vehicle, site), chevron on the right. Tap opens the detail.
- Every list has: filter bar, result count, export button (Excel / CSV), pagination ("Load more" on mobile, pages on desktop), empty state.
- Soft-deleted rows are hidden by default; admins can show them with a filter; they then appear with strikethrough + "Deleted" badge.

---

## 9. Forms and data entry

The most important part of the app. Target: **a typical entry in under 1 minute** (requirements §11).

### 9.1 Layout

- One column, max 560 px wide, **about 8 fields visible at most**. Group related fields under small `subhead` section labels.
- Label **above** the field (never placeholder-only), helper text below in `footnote`.
- Order fields the way the clerk sees the world: date → site → what (vehicle / member / material) → weight → method → notes.
- Defaults that save time: date = today (Nairobi), site = the user's site (locked for site-bound roles), last-used vehicle first in the list. **Weighed/estimated has no default** (DQ-02).
- Sticky **Save** bar at the bottom on mobile; after saving show a toast with "Add another" and "View".

### 9.2 Inputs

- Height 48 px mobile / 40 px desktop, `body` size (16 px), 10 px radius, `input` border, focus = 2 px `ring` + 2 px offset.
- **Weight input** (`weight-input.tsx`): `inputmode="decimal"`, large right-aligned number, "kg" suffix inside the field, thousands separators shown when not focused.
- **Money input:** `inputmode="decimal"`, "KES" prefix inside the field.
- **Weighed / Estimated:** a two-button **segmented control**, full width, 48 px tall, nothing selected at first; Estimated shows the amber marker when chosen.
- **Pickers with many options** (member, vehicle, buyer): searchable combobox (`combobox` / `command`) in a bottom sheet on mobile; search by name **and** number.
- **Short fixed lists** (route A/B, load type, payment status): segmented control or radio cards, not a dropdown.
- **Date:** native date input on mobile (fastest, familiar), shadcn calendar on desktop. Display DD/MM/YYYY.
- **Multi-line rows** (sorting lines, sale lines, multi-material deliveries): each line is a compact card with material + kg (+ price), "Add material" secondary button below, running total shown live at the bottom.

### 9.3 Validation

- Validate **inline, when the user leaves a field**, and again on submit (same Zod schema as the server).
- **Errors** (blocking): red text + icon under the field, red border, field focused on submit. Message says how to fix it: "Weight must be more than 0 kg."
- **Warnings** (non-blocking, §7 of the spec): amber alert above the Save bar with the reason and two actions: **"Check entry"** and **"Save anyway"**. Example: "A trip for KBZ 123A to the MRF was saved at 10:05 today. Is this a different trip?"
- Never clear what the user typed after an error.

---

## 10. Data display

### 10.1 Number formats

| Value | Format | Example |
|---|---|---|
| Weight (kg) | Thousands separator, up to 2 decimals, drop `.00` in lists | `4,250 kg`, `12.50 kg` |
| Tonnes | 2 decimals | `12.35 t` |
| Money | `KES` prefix, thousands separator, 2 decimals in records, none on KPI tiles | `KES 1,250.00` / `KES 1,250` |
| Percent | 1 decimal | `38.4%` |
| Date | DD/MM/YYYY; lists may use `12 Jan` when the year is clear | `12/01/2027` |
| Time | 24-hour | `14:05` |
| Empty / not applicable | En dash, muted | `–` |
| Division by zero | `–` with a tooltip "No data for this period" | |

All formatting goes through `src/lib/format.ts` (`formatKg`, `formatTonnes`, `formatKes`, `formatPct`, `formatDate`), locale `en-KE`, time zone `Africa/Nairobi`. No ad-hoc `toFixed` in components.

### 10.2 KPI tiles

```
┌──────────────────────────┐
│ Recovered          ● ── │  label (subhead, muted) + indicator color dot
│ 12.35 t                  │  display, tabular
│ ▲ 8.2% vs last month     │  footnote; green ▲ / grey ▼ (never red for "down")
│ 14% estimated            │  footnote, amber when > 0
└──────────────────────────┘
```
- Stack 1 per row at 360 px, 2 at `sm`, 3–4 at `md+`.
- Tappable (DSH-04 drill-down) with a chevron when the feature is on.

### 10.3 Charts (Recharts via `src/components/ui/chart.tsx`)

- Full width on mobile, height 240 px mobile / 300 px desktop.
- Colors from §3.3 only. Max 7 series; group the rest into "Other".
- Light grid lines (`border` color, horizontal only), no chart borders, no 3D, no pie charts with more than 4 slices (use bars).
- Axis labels `caption`, `muted-foreground`; values abbreviated (`12 t`, `KES 45k`).
- Tooltip = `popover` surface with exact formatted values.
- Every chart has a footnote: **"Data from 01/01/2027 to 31/01/2027 · 14% estimated"** (requirements §9.3).
- Estimated portions: same color with a diagonal hatch pattern (SVG pattern), explained in the legend.
- Empty period: an empty-state message in the chart area, not an empty axis.

---

## 11. Feedback and states

Four kinds of feedback: **status, completion, warning, error.**

| Situation | Pattern |
|---|---|
| Saved / exported / approved | Toast, bottom on mobile (above the tab bar), bottom-right on desktop; 4 s; success icon; optional action ("View", "Undo" where undo exists) |
| Non-blocking problem (duplicate, old date, over capacity) | Inline amber alert with actions (§9.3) |
| Blocking field error | Inline under the field (§9.3) |
| Page/load error | Inline alert in the content area with "Try again" — never a blank screen |
| No permission (403) | Friendly page: "You don't have access to this page" + link to the user's home |
| No internet | Top banner "You're offline. Your entry has not been saved." The form keeps what was typed |
| Loading | Skeletons shaped like the content (`skeleton`) for lists and tiles; spinner only inside buttons. Show nothing for the first 300 ms to avoid flicker |
| Empty list | Icon + one sentence + the main action: "No truck trips this week. **Record a trip**" |

Toasts and alerts are announced to screen readers (`role="status"` / `role="alert"`).

---

## 12. Motion

Motion explains what happened; it never decorates or delays work. Framer Motion is installed — use it for springs; CSS transitions for simple color/opacity changes.

### 12.1 Defaults

| Use | Motion |
|---|---|
| Press feedback | CSS, `transform: scale(0.98)`, 100 ms ease-out, **on press** |
| Hover / color / theme change | CSS, 150–200 ms ease-out on `color`, `background-color`, `border-color` |
| Default UI spring (popovers, menus, toasts, list insert) | `{ type: "spring", bounce: 0, duration: 0.35 }` (critically damped, no overshoot) |
| Bottom sheet / drawer (gesture-driven) | `{ type: "spring", bounce: 0.15, duration: 0.3 }`, follows the finger 1:1, carries release velocity, rubber-bands at the top |
| Page transitions | None, or a 150 ms fade. No slides between pages |
| Number changes on KPI tiles | None (no counting-up animations: they slow reading) |

### 12.2 Rules

- **Spatial consistency:** things leave the way they came. Sheets come up from the bottom and go down; popovers grow from their trigger (`transform-origin` at the trigger).
- **Interruptible:** never block input during an animation; a sheet being closed can be grabbed again.
- Animate only `transform` and `opacity`.
- No looping or attention-seeking animations.
- **`prefers-reduced-motion: reduce`**: replace movement with a 150 ms opacity fade; drop bounce. **`prefers-reduced-transparency`**: solid bars (§6). **`prefers-contrast: more`**: solid surfaces, stronger borders (`foreground` at 40%).

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```
(and pass `reducedMotion="user"` to Framer Motion's `MotionConfig` in `providers.tsx`).

---

## 13. Icons

- **Phosphor** (`@phosphor-icons/react`, already the shadcn icon library). **Regular** weight by default, **Fill** weight for the active tab bar item and selected states. No mixing icon sets.
- Sizes: 20 px inline with text, 24 px in buttons, tab bar and list rows, 32 px on Record hub tiles.
- Icons inherit `currentColor`. An icon-only button always has an `aria-label` and a tooltip on desktop.

**Fixed icon per concept** (use the same one everywhere):

| Concept | Icon |
|---|---|
| Truck trip | `Truck` |
| MRF intake | `Tray` / `ArrowSquareIn` |
| Member delivery | `HandArrowDown` |
| Sorting | `FunnelSimple` |
| Sale | `Receipt` |
| Disposal | `Trash` |
| Member | `User` / `Users` |
| Payment | `Money` |
| Dashboard | `ChartBar` |
| Reports | `FileText` |
| Export | `DownloadSimple` |
| Approve | `SealCheck` |
| Estimated | `Scales` with a `Question` badge, or just the "Est." badge |
| Settings / reference data | `GearSix` |

Check names against the installed Phosphor version before use.

---

## 14. Writing and language

- **Plain, short words** — clerks may read English as a second language. "Save truck trip", not "Submit". "Weight (kg)", not "Mass".
- Buttons say what they do: verb + object ("Record sale", "Export to Excel").
- Sentence case everywhere ("Truck trips", not "Truck Trips").
- Errors say what happened and how to fix it; no codes, no blame.
- Same word for the same thing everywhere: *truck trip* (not load/run), *intake*, *member delivery*, *sorting batch*, *sale*, *disposal*, *weighed / estimated*.
- **Swahili (ADM-10, Should):** all UI text comes from `next-intl` message files from day one, even before Swahili exists, so nothing is hard-coded. Swahili strings run about 20–30% longer: never fix button or label widths.

---

## 15. Accessibility

Required by requirements §11 ("large touch targets, labels on every field, enough contrast, simple words").

- Touch targets **≥ 44 × 44 px** (48 px for primary controls on mobile), with ≥ 8 px between targets.
- Every input has a visible `<label>`; errors linked with `aria-describedby`; required fields marked in text ("Required"), not only with `*`.
- Visible focus ring on every interactive element (`ring` token, 2 px + 2 px offset); never `outline: none` without a replacement.
- Whole app usable with the keyboard; logical tab order; dialogs trap focus and return it on close.
- Contrast targets in §3.4; check both themes.
- Text resizes to 200% without breaking (use `rem`, avoid fixed heights on text containers).
- Charts have a text alternative: the summary table below or a "View as table" toggle.
- `lang="en"` / `lang="sw"` set on `<html>` per language.

---

## 16. Performance budget

Requirements §11: first load < 1 MB, later pages < 300 KB, ~3 s on 4G.

- System fonts (no font download).
- Server Components by default; `"use client"` only for interactive pieces (forms, charts, sheets). Keep Recharts and Framer Motion out of pages that don't need them (`next/dynamic` for charts).
- Icons imported individually (`@phosphor-icons/react/dist/ssr/Truck`), never the whole set.
- No images in the app UI except logos (SVG) and receipt photos (lazy, compressed).
- Test on a low-end Android device over throttled 4G before each UAT round.

---

## 17. Reports (PDF and Excel)

Reports R1–R4 use the same design language, adapted for print.

- **PDF** (`@react-pdf/renderer`), A4 portrait (landscape allowed for wide tables), 18 mm margins, always light.
- Header: County logo left, report title (`title-2` equivalent, petrol), period and "Generated DD/MM/YYYY HH:mm by <user>" in muted text. Footer: page "x of y", "Supported by GIZ" mark (once approved), data protection note when member data appears (R4 shows aggregates only).
- Fonts: PDF uses **Helvetica** (built into PDF readers, no embedding cost) — the closest match to the system font.
- Tables: ink text, `muted` header fill, hairline `border` rows, numbers right-aligned, totals row bold.
- Charts in PDFs: same indicator and material colors as §3.3 (rendered as SVG).
- Every table/chart states its estimated share.
- **Excel** (ExcelJS): one sheet per table, header row bold with `#E6EEF0` fill and frozen, number formats set on cells (`#,##0.00` for kg and KES, `0.0%` for rates, `dd/mm/yyyy` for dates), column widths fitted, a first "About" sheet with the report title, period, generated date/user and indicator definitions.

---

## 18. Implementation

Replace the color and font parts of `src/app/globals.css` with the tokens below (keep the existing `@theme inline` mappings and add the new ones). Then remove the `Inter` / `Geist_Mono` imports from `src/app/layout.tsx`.

```css
@theme inline {
  --font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
               "Helvetica Neue", Arial, "Noto Sans", sans-serif;
  --font-heading: var(--font-sans);
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;

  --color-success: var(--success);
  --color-success-bg: var(--success-bg);
  --color-warning: var(--warning);
  --color-warning-bg: var(--warning-bg);
  --color-info: var(--info);
  --color-info-bg: var(--info-bg);
  --color-indicator-received: var(--indicator-received);
  --color-indicator-recovered: var(--indicator-recovered);
  --color-indicator-sold: var(--indicator-sold);
  --color-indicator-disposed: var(--indicator-disposed);
  --color-indicator-payments: var(--indicator-payments);
  /* existing shadcn mappings stay as they are */
}

:root {
  --radius: 0.75rem;

  --background: #F4F7F8;
  --foreground: #153743;
  --card: #FFFFFF;
  --card-foreground: #153743;
  --popover: #FFFFFF;
  --popover-foreground: #153743;
  --primary: #146269;
  --primary-foreground: #FFFFFF;
  --secondary: #E0EEF3;
  --secondary-foreground: #146269;
  --muted: #E6EEF0;
  --muted-foreground: #4F6B79;
  --accent: #F2FFC7;
  --accent-foreground: #153743;
  --destructive: #C80F0F;
  --border: #D5DDE2;
  --input: #D5DDE2;
  --ring: #146269;

  --success: #587C12;   --success-bg: #F2FFC7;
  --warning: #A85D0D;   --warning-bg: #FFF7D6;
  --info: #0072AB;      --info-bg: #E0F6FE;

  --indicator-received: #146269;
  --indicator-recovered: #587C12;
  --indicator-sold: #0072AB;
  --indicator-disposed: #5A7A8B;
  --indicator-payments: #894AC9;

  /* material groups: chart-1..7 */
  --chart-1: #94B91B; /* organic  */
  --chart-2: #DD7913; /* paper    */
  --chart-3: #0072AB; /* plastics */
  --chart-4: #146269; /* glass    */
  --chart-5: #5A7A8B; /* metals   */
  --chart-6: #894AC9; /* other    */
  --chart-7: #153743; /* residual */

  --sidebar: #FFFFFF;
  --sidebar-foreground: #153743;
  --sidebar-primary: #146269;
  --sidebar-primary-foreground: #FFFFFF;
  --sidebar-accent: #E0EEF3;
  --sidebar-accent-foreground: #146269;
  --sidebar-border: #D5DDE2;
  --sidebar-ring: #146269;
}

.dark {
  --background: #0B1D24;
  --foreground: #E6EEF0;
  --card: #132A33;
  --card-foreground: #E6EEF0;
  --popover: #1B3640;
  --popover-foreground: #E6EEF0;
  --primary: #4FB0B8;
  --primary-foreground: #0B1D24;
  --secondary: #1B3640;
  --secondary-foreground: #BCE3ED;
  --muted: #1B3640;
  --muted-foreground: #AABDC8;
  --accent: #2B3A10;
  --accent-foreground: #BAE23A;
  --destructive: #F07272;
  --border: #2A4753;
  --input: #2A4753;
  --ring: #BAE23A;

  --success: #BAE23A;   --success-bg: #22300B;
  --warning: #FDC400;   --warning-bg: #3A2C05;
  --info: #84DCFC;      --info-bg: #0B2C3D;

  --indicator-received: #4FB0B8;
  --indicator-recovered: #BAE23A;
  --indicator-sold: #84DCFC;
  --indicator-disposed: #AABDC8;
  --indicator-payments: #BC81F2;

  --chart-1: #BAE23A;
  --chart-2: #FDC400;
  --chart-3: #84DCFC;
  --chart-4: #4FB0B8;
  --chart-5: #AABDC8;
  --chart-6: #BC81F2;
  --chart-7: #D5DDE2;

  --sidebar: #132A33;
  --sidebar-foreground: #E6EEF0;
  --sidebar-primary: #4FB0B8;
  --sidebar-primary-foreground: #0B1D24;
  --sidebar-accent: #1B3640;
  --sidebar-accent-foreground: #BCE3ED;
  --sidebar-border: #2A4753;
  --sidebar-ring: #BAE23A;
}

@layer base {
  html {
    font-family: var(--font-sans);
    font-optical-sizing: auto;
    -webkit-text-size-adjust: 100%;
  }
  body { @apply bg-background text-foreground; }
  * { @apply border-border outline-ring/50; }
}
```

- Shared formatting helpers: `src/lib/format.ts` (§10.1).
- Shared app components: `weight-input`, `money-input`, `method-toggle` (weighed/estimated), `kpi-tile`, `record-list` (table + row cards), `filter-bar`, `export-menu`, `empty-state`, `page-header`, `bottom-tab-bar`.
- A `/design` page (dev only, not in production) showing every token and component in both themes — the visual check before each UAT round.

---

## 19. Review checklist

Run before merging any screen:

- [ ] Uses only tokens (no raw hex, no arbitrary `px` spacing, no new font sizes)
- [ ] Works at 360 px with no horizontal scroll; touch targets ≥ 44 px
- [ ] Light **and** dark mode checked; contrast passes (§3.4)
- [ ] One primary action; labels above fields; weighed/estimated has no default
- [ ] Numbers use `format.ts`, tabular figures, units in muted text
- [ ] Estimated values marked with the "Est." badge / hatch
- [ ] Loading, empty, error and no-permission states exist
- [ ] Keyboard and screen reader usable; focus ring visible
- [ ] Reduced motion / transparency respected
- [ ] No member personal data shown to roles that may not see it
- [ ] All UI text comes from the message files (ready for Swahili)
