# DESIGN: Taita Taveta Digital Waste Tool

The design system for the whole app. Every screen, component, chart and PDF follows this file, so the app looks and behaves the same everywhere.

- **Spec:** [`requirements.md`](requirements.md) (§9 dashboards, §11 non-functional, §12.3 data protection)
- **Plan:** [`PROGRESS.md`](PROGRESS.md)
- **Stack:** Next.js 16, Tailwind CSS v4, shadcn/ui (Base UI), Phosphor icons, Recharts, Framer Motion, next-themes
- **Approach:** Vercel's **Geist** design system (https://vercel.com/geist): neutral grays, high contrast, Geist Sans and Geist Mono, thin borders, small radii, dense but calm layouts. Adapted for **low-end Android phones on mobile data** (bigger touch targets on phones, 16 px inputs).
- **Source of the values:** read from Vercel's live Geist pages on 16 Dec 2026 (colors, typography, materials). Where Geist publishes no number (shadows, button heights) this file says so and gives our own value.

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

The tool belongs to **Taita Taveta County Government**, supported by **GIZ** (through IACL). The interface follows **Vercel's Geist** look: black, white and grays carry the whole UI, and color appears only where it means something (status, materials, charts). GIZ's identity lives in the **logos** on the login page and reports, not in the UI colors. GIZ red is never used as a UI color.

| Rule | |
|---|---|
| App name in the header | "Waste Records" (short) / "Taita Taveta Digital Waste Tool" (login page, reports). Final name to confirm with IACL. |
| Logos | County logo on the login page, report headers, and the About screen. GIZ logo **only** as "Supported by" on the login page footer and report footers, following GIZ's co-branding rules. **Logos and permission to use them are an open item: get the files and approval from IACL.** |
| Never | Use the GIZ logo as the app's own logo, recolor it, or put it in the app header. |

---

## 3. Color

### 3.1 Source palette (Geist scales)

Geist uses **two backgrounds** and **10-step scales** (100–1000). Each gray step has one job. Values were read from vercel.com/geist/colors (light and dark themes). Components never use these directly; they use the semantic tokens in 3.2.

**Backgrounds**

| Token | Light | Dark | Use |
|---|---|---|---|
| `background-100` | `#FFFFFF` | `#0A0A0A` | Cards, inputs, popovers, dialogs (element background) |
| `background-200` | `#FAFAFA` | `#000000` | Page background, sidebar |

**Gray** (the workhorse: text, icons, fills, borders)

| Step | Light | Dark | Job |
|---|---|---|---|
| 100 | `#F2F2F2` | `#1A1A1A` | Component background (muted fill, skeleton) |
| 200 | `#EBEBEB` | `#1F1F1F` | Hover background |
| 300 | `#E6E6E6` | `#292929` | Active / pressed background |
| 400 | `#EBEBEB` | `#2E2E2E` | Default border |
| 500 | `#C9C9C9` | `#454545` | Hover border |
| 600 | `#A8A8A8` | `#878787` | Active border |
| 700 | `#8F8F8F` | `#8F8F8F` | High-contrast background (disabled solid) |
| 800 | `#7D7D7D` | `#7D7D7D` | Hover on high-contrast background |
| 900 | `#4D4D4D` | `#A1A1A1` | **Secondary text and icons** |
| 1000 | `#171717` | `#EDEDED` | **Primary text and icons**, primary button fill |

**Gray alpha** (only where the background must show through: borders on any surface, shadows, overlays): `gray-alpha-400` = `#00000014` light / `#FFFFFF24` dark. We use it for **all hairline borders**.

**Accent scales** (step 700 = solid fill, step 900 = text on a light/dark surface)

| Scale | 700 (both themes) | 900 light | 900 dark |
|---|---|---|---|
| Blue | `#0072F5` | `#0068D6` | `#52A8FF` |
| Red | `#E5484D` | `#CB2A2F` | `#FF6166` |
| Amber | `#FFB224` | `#A35200` | `#F2A20D` |
| Green | `#45A557` | `#297A3A` | `#62C073` |
| Teal | `#12A594` | — | — |
| Purple | `#8E4EC6` | — | — |

### 3.2 Semantic tokens

Components use these names only (they map onto shadcn's CSS variables, see §18).

| Token | Light | Dark | Geist source | Meaning |
|---|---|---|---|---|
| `background` | `#FAFAFA` | `#000000` | background-200 | Page |
| `card` / `popover` | `#FFFFFF` | `#0A0A0A` | background-100 | Surfaces that hold content |
| `foreground` | `#171717` | `#EDEDED` | gray-1000 | Main text |
| `muted` | `#F2F2F2` | `#1A1A1A` | gray-100 | Subtle fills, table header, skeletons |
| `muted-foreground` | `#4D4D4D` | `#A1A1A1` | gray-900 | Secondary text, hints, units |
| `accent` | `#EBEBEB` | `#1F1F1F` | gray-200 | Hover background (rows, menu items, ghost buttons) |
| `border` | `#00000014` | `#FFFFFF24` | gray-alpha-400 | Hairlines on every surface |
| `input` | `#00000014` | `#FFFFFF24` | gray-alpha-400 | Input border (hover → gray-500) |
| `primary` | `#171717` | `#EDEDED` | gray-1000 | **Main action**: black button in light, white in dark |
| `primary-foreground` | `#FFFFFF` | `#0A0A0A` | background-100 | Text on primary |
| `secondary` | `#FFFFFF` | `#0A0A0A` | background-100 + border | Secondary button (white with border) |
| `link` | `#0068D6` | `#52A8FF` | blue-900 | Inline links |
| `ring` | `#0072F5` | `#52A8FF` | blue-700 / blue-900 | Focus ring |
| `destructive` | `#CB2A2F` | `#FF6166` | red-900 | Delete, errors |
| `success` | `#297A3A` | `#62C073` | green-900 | Saved, approved, weighed |
| `warning` | `#A35200` | `#F2A20D` | amber-900 | Duplicate, old date, estimated |
| `info` | `#0068D6` | `#52A8FF` | blue-900 | Tips, neutral notices |
| `*-bg` | the colour at 10 % | the colour at 14 % | — | Badge and alert backgrounds |

**Rules**
- **Black and white do the work.** The primary button is `gray-1000` (black in light, white in dark). Color is never decoration.
- **Color means something.** Blue = link/focus/info. Green = good/recovered/weighed. Amber = warning/estimated. Red = error/destructive.
- **Never rely on color alone:** status always has an icon or a word too (e.g. amber "Est." badge, not just an amber number).
- Amber 700 (`#FFB224`) is a fill only, with dark text. For amber text use amber-900.

### 3.3 Domain colors

**Weight method** (used everywhere a weight appears):

| Method | Display |
|---|---|
| Weighed | Plain number. Optional small green check icon in detail views. |
| Estimated | Number followed by an amber **"Est."** badge (`warning` text on `warning-bg`). In charts, estimated parts use a hatched pattern of the same color. |

**Indicators** (dashboards and reports), all from Geist 700 steps so they read in both themes:

| Indicator | Color |
|---|---|
| Received at MRF | Blue `#0072F5` |
| Recovered | Green `#45A557` |
| Sold / revenue | Teal `#12A594` |
| Disposed / residual | Gray-700 `#8F8F8F` (not red: disposal is not an error) |
| Payments to members | Purple `#8E4EC6` |

**Material groups** (charts, badges, legends; order follows `material_category.sort_order`):

| Group | Color |
|---|---|
| Organic | Green `#45A557` |
| Paper | Amber `#FFB224` |
| Plastics | Blue `#0072F5` |
| Glass | Teal `#12A594` |
| Metals | Gray-700 `#8F8F8F` |
| Other (textiles, e-waste, other) | Purple `#8E4EC6` |
| Residual | Gray-1000 (`#171717` / `#EDEDED`) |

When a chart shows individual materials of one group (e.g. PET, HDPE, LDPE, PP), use the group color at 100 / 75 / 55 / 40 % opacity, never a new hue.

### 3.4 Contrast targets

- Body text and labels: **≥ 4.5 : 1** (WCAG AA). Gray-1000 on white ≈ 17.9 : 1; gray-900 on white ≈ 8.5 : 1; gray-900 dark (`#A1A1A1`) on black ≈ 8.3 : 1.
- Large text, icons, input borders, focus rings, chart marks: **≥ 3 : 1**. Hairline borders (gray-alpha-400) are decorative; an input must still be identifiable by its label and its hover/focus border.
- **Never put body text in gray-700 or gray-800**; they are for fills only.

### 3.5 Light and dark mode

- Both themes ship. **Default: follows the device**; users can choose Light, Dark or Same as device in the account menu (`next-themes`, class strategy).
- Dark mode is Geist's: a **pure black page** (`#000`) with **`#0A0A0A` cards** and white-alpha hairlines; no shadows on cards.
- No flash on load (`suppressHydrationWarning` + `next-themes` script, already in `layout.tsx`).
- Charts follow the theme; **PDF and Excel reports are always light**.

---

## 4. Typography

### 4.1 Font

**Geist Sans** for all text and **Geist Mono** for codes, IDs and inline technical values, from the `geist` npm package (self-hosted by `next/font`, so no request to Google or Vercel at runtime; SIL Open Font License 1.1).

```ts
// src/app/layout.tsx
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
<html className={`${GeistSans.variable} ${GeistMono.variable}`}>
```
```css
--font-sans: var(--font-geist-sans), system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--font-mono: var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
```

- **All numbers use tabular figures** (`tabular-nums`) so columns of weights and KES line up.
- Body text is `antialiased` (as on vercel.com).

### 4.2 Type scale

Our token names stay; the values are Geist's (measured on vercel.com/geist/typography). Geist headings are **600 with tight negative tracking**; body and labels are **400 with no tracking**; emphasis is 500 or 600.

| Token | Size / line height | Weight | Tracking | Geist class | Use |
|---|---|---|---|---|---|
| `display` | 32 / 40 px | 600 | -0.04em | heading-32 | KPI tile number |
| `title-1` | 24 / 32 px | 600 | -0.04em | heading-24 | Page title |
| `title-2` | 20 / 26 px | 600 | -0.02em | heading-20 | Section headers |
| `title-3` | 16 / 24 px | 600 | -0.02em | heading-16 | Card titles, dialog titles |
| `body` | 16 / 24 px | 400 | 0 | copy-16 | Paragraphs; **inputs on phones** (16 px stops iOS zooming) |
| `callout` | 14 / 20 px | 400 | 0 | copy-14 / label-14 | **The default UI size**: table cells, list rows, inputs on desktop, menu items |
| `subhead` | 14 / 20 px | 500 | 0 | label-14 strong / button-14 | Field labels, buttons, tabs |
| `footnote` | 13 / 18 px | 400 | 0 | copy-13 | Helper text, secondary lines, chart notes |
| `caption` | 12 / 16 px | 500 | 0 | label-12 | Badges, axis labels. **Minimum size anywhere.** |

(The vercel.com page did not give a clean reading for heading-24; its value follows the same rule as heading-32: size + 8 px line height, -0.04em.)

**Rules**
- Most of the UI is 14 px (`callout` / `subhead`); big type is rare.
- One title per screen. No all-caps text.
- Units sit next to numbers in `muted-foreground`: **1,234.50** <sub>kg</sub>.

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
| `xl` | ≥ 1280 px | More room for table columns and chart grids |

- Lists, tables and dashboards use the **full width** beside the sidebar (24–32 px side padding), as Vercel's dashboard does. Entry forms stay at most **560 px** wide and long text at most ~70 characters, so they never stretch across a wide screen.
- Must work at **360 px with no horizontal scroll** on any screen (requirements §9.3, AT-18).
- Respect phone safe areas: `padding-bottom: env(safe-area-inset-bottom)` on the bottom bar and sticky form actions.

### 5.3 Radius

Geist "materials" radii: **6 px** for everyday surfaces and controls, **12 px** for raised surfaces and floating menus and dialogs, **16 px** for full-screen sheets.

| Element | Radius | Tailwind |
|---|---|---|
| Badges, checkbox, small chips | 4 px | `rounded-sm` |
| Inputs, buttons, tooltips, list rows inside a card | 6 px | `rounded-md` |
| Segmented controls, small tiles | 8 px | `rounded-lg` |
| Cards, popovers, menus, dialogs | 12 px | `rounded-xl` |
| Bottom sheets (top corners), full-screen panels | 16 px | `rounded-2xl` |
| Avatars, status dots | full | `rounded-full` |

---

## 6. Surfaces, depth and materials

Geist separates surfaces with **1 px borders**, not shadows. Shadows only appear on floating things (menus, dialogs), and they are translucent.

| Level | Surface | Light | Dark |
|---|---|---|---|
| 0 | Page | `background` (#FAFAFA) | `background` (#000) |
| 1 | Card, table, form | `card` + 1 px `border`, no shadow | same |
| 2 | Top bar, bottom tab bar, sticky form actions | `background` + bottom/top border (no blur needed) | same |
| 3 | Popover, menu, tooltip | `popover` + border + `shadow-md` | `popover` + border |
| 4 | Dialog, sheet | `popover` + border + `shadow-lg` over a scrim | same, darker scrim |

**Shadows** (Geist publishes none; ours are translucent black, as the Geist colors page asks):
```css
--shadow-sm: 0 1px 2px #0000000a;
--shadow-md: 0 4px 8px -4px #0000001a, 0 16px 24px -8px #0000000f;
--shadow-lg: 0 8px 16px -4px #0000001f, 0 24px 32px -8px #00000014;
```
In dark mode, shadows are invisible on black: the border does the job.

**Bars** (`.material-bar`): the page background at 80 % with a light blur and a hairline border, so scrolled content fades under it. Reduced-transparency users get a solid background.

**Scrim** for dialogs and sheets: `rgb(0 0 0 / 0.4)` light, `rgb(0 0 0 / 0.7)` dark.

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
| `default` (primary) | gray-1000 fill (black / white), background-100 text | **One per screen**: Save, Submit, Approve |
| `outline` / `secondary` | background-100 fill, 1 px border, hover gray-100 | Second action: Cancel, Export, Filters |
| `ghost` (Geist "tertiary") | No fill, hover gray-200 | Toolbar and row actions |
| `destructive` | red-700 fill, white text | Delete (only inside a confirmation dialog) |
| `link` | blue-900 text, underline on hover | Inline navigation |

- **Sizes** (Geist gives sizes but no numbers; ours): small 32 px, **default 40 px**, large 48 px. On phones the default is **44 px** (`h-11 sm:h-10`) so it is easy to tap; icon buttons are at least 40 × 40 px. Radius 6 px, label `subhead` (14 px / 500).
- Labels say **verb + noun**: "Save trip", "Add user", "Reset password".
- Busy state: keep the label, add a spinner, keep the button focusable, block double-submit.
- Disable a button only when the action is impossible, and say why nearby.

### 8.2 Cards

`card` surface, 1 px border, **12 px radius**, no shadow, `p-4 md:p-6`. Title (`title-3`) + optional description (`footnote`, muted) + content. Sections inside a card are split by a full-width border (as Vercel's "Production Deployment" card), not by gaps.

### 8.3 Badges and chips

- **Status badges**: `caption` (12 px / 500), 4 px radius or pill, colored text on the matching `*-bg`: Est. (warning), Approved (success), Pending (warning), Paid (success), Deleted (destructive), Inactive (muted).
- **Status dots**: an 8 px dot + word ("● Ready"), as Vercel shows deployment status.
- **Filter chips**: outline, 6 px radius; selected = gray-1000 border with a check icon.

### 8.4 Dialogs and sheets

- **Desktop:** centered dialog, 12 px radius, border + `shadow-lg`. Width fits the content: 480 px for confirmations, up to 768 px for forms (two-column fields). Header (title + description), body, and a footer bar with the actions on the right, separated by a border.
- **Mobile:** bottom sheets for pickers, filters and confirmations.
- **Confirmation dialogs only for destructive or irreversible actions.** They name the thing and the consequence.
- Duplicate warnings are **not** dialogs; they are inline alerts (see §11).

### 8.6 Loading

Use **skeletons** shaped like the content (gray-100 blocks with a subtle pulse), as Vercel's dashboard does, not spinners in the middle of the page. Spinners are only for buttons that are busy.

### 8.5 Tables and lists

- **≥ 768 px:** table (`table`) with a sticky header (`muted` fill, `subhead`), row height 40–48 px, numbers right-aligned with `tabular-nums`, a **totals row** at the bottom in `body-strong` on `muted`.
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

- Height 44 px on phones / 40 px from `sm` up (`h-11 sm:h-10`); text `body` (16 px) on phones and `callout` (14 px) from `sm` up; 6 px radius, `input` border, hover gray-500 border, focus = blue `ring` (3 px at 30 %) + ring-colored border.
- **Weight input** (`weight-input.tsx`): `inputmode="decimal"`, large right-aligned number, "kg" suffix inside the field, thousands separators shown when not focused.
- **Money input:** `inputmode="decimal"`, "KES" prefix inside the field.
- **Weighed / Estimated:** a two-button **segmented control**, full width, 44 px tall, nothing selected at first; Estimated shows the amber marker when chosen.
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

### 11.1 Toasts

Vercel's style: a **solid colour card** (12 px radius, shadow-lg), one short message in 14 px / 500, no icon. Bottom-right on desktop; on phones full width just above the tab bar. They stack, newest in front; hover or focus fans them out; swipe to dismiss.

| Tone | Colour | Text | Use |
|---|---|---|---|
| `success` | green-900 `#297A3A` | white | Saved, added, approved, exported |
| `info` | blue-700 `#0072F5` | white | Neutral news ("Reload to see the change") |
| `warning` | amber-700 `#FFB224` | gray-1000 | Done, but check something |
| `error` | red-900 `#CB2A2F` | white | Failed actions not tied to one field |
| default / `loading` | gray-1000 (black / white) | inverse | Small confirmations ("Copied"), progress with a spinner |

- **No action:** a close **X** on the right. **With one action:** "Dismiss" (text) + the action as a light button, bottom-right (e.g. "Add another", "View trip", "Try again"). Never more than one action.
- **Timing:** 4 s; 6 s with an action; a loading toast stays until it is updated to its result.
- **Copy:** one sentence; past tense for results ("Ward added."); errors say what to do next.
- **Not for:** field errors (inline under the field), warnings that need a decision (inline amber alert), anything that must be copied (temporary passwords stay in the pop-up).
- **Code:** `notify.success("Ward added.")`, `notify.error(msg, { action: { label: "Try again", onClick } })`, `const id = notify.loading("Exporting…")` then `notify.update(id, "success", "Report exported.")`, all from `src/components/ui/toast.tsx`. Every variant can be tried at `/dev/toasts` (development only).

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

- Touch targets **≥ 44 × 44 px** (primary controls 44 px on phones, 40 px on desktop), with ≥ 8 px between targets.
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

- Geist Sans and Mono are self-hosted by `next/font` (variable fonts, preloaded, `font-display: swap`); no third-party font request.
- Server Components by default; `"use client"` only for interactive pieces (forms, charts, sheets). Keep Recharts and Framer Motion out of pages that don't need them (`next/dynamic` for charts).
- Icons imported individually (`@phosphor-icons/react/dist/ssr/Truck`), never the whole set.
- No images in the app UI except logos (SVG) and receipt photos (lazy, compressed).
- Test on a low-end Android device over throttled 4G before each UAT round.

---

## 17. Reports (PDF and Excel)

Reports R1–R4 use the same design language, adapted for print.

- **PDF** (`@react-pdf/renderer`), A4 portrait (landscape allowed for wide tables), 18 mm margins, always light.
- Header: County logo left, report title (`title-2` equivalent, gray-1000), period and "Generated DD/MM/YYYY HH:mm by <user>" in muted text. Footer: page "x of y", "Supported by GIZ" mark (once approved), data protection note when member data appears (R4 shows aggregates only).
- Fonts: PDF uses **Helvetica** (built into PDF readers, no embedding cost) — the closest built-in match to Geist Sans.
- Tables: ink text, `muted` header fill, hairline `border` rows, numbers right-aligned, totals row bold.
- Charts in PDFs: same indicator and material colors as §3.3 (rendered as SVG).
- Every table/chart states its estimated share.
- **Excel** (ExcelJS): one sheet per table, header row bold with `#F2F2F2` fill and frozen, number formats set on cells (`#,##0.00` for kg and KES, `0.0%` for rates, `dd/mm/yyyy` for dates), column widths fitted, a first "About" sheet with the report title, period, generated date/user and indicator definitions.

---

## 18. Implementation

`src/app/globals.css` holds every token in this file (the source of truth for exact values; §3–§6 explain them). Fonts are loaded in `src/app/layout.tsx` from the `geist` package (§4.1). The shadcn components in `src/components/ui/` use the radius scale in §5.3 (controls `rounded-md`, surfaces `rounded-xl`).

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
