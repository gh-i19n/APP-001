---
name: Eventorch
description: A quiet, high-signal operations room for running corporate events.
colors:
  paper: "oklch(0.985 0.004 255)"
  surface: "oklch(0.998 0.001 255)"
  surface-subtle: "oklch(0.96 0.008 255)"
  surface-hover: "oklch(0.925 0.01 255)"
  ink: "oklch(0.225 0.018 260)"
  ink-muted: "oklch(0.44 0.022 260)"
  muted: "oklch(0.55 0.022 260)"
  hairline: "oklch(0.86 0.014 255)"
  hairline-strong: "oklch(0.76 0.018 260)"
  decision-cobalt: "oklch(0.5 0.19 264)"
  cobalt-deep: "oklch(0.44 0.18 264)"
  cobalt-mist: "oklch(0.94 0.035 264)"
  success: "oklch(0.41 0.12 150)"
  success-subtle: "oklch(0.945 0.035 150)"
  warning: "oklch(0.43 0.105 75)"
  warning-subtle: "oklch(0.95 0.04 75)"
  danger: "oklch(0.46 0.17 25)"
  danger-hover: "oklch(0.4 0.16 25)"
  danger-subtle: "oklch(0.95 0.04 25)"
  inverse-surface: "oklch(0.18 0.014 260)"
  inverse-ink: "oklch(0.94 0.008 255)"
  inverse-muted: "oklch(0.72 0.018 255)"
  inverse-cobalt: "oklch(0.72 0.14 264)"
typography:
  display:
    fontFamily: "'Schibsted Grotesk', Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "normal"
  body:
    fontFamily: "'Schibsted Grotesk', Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "'IBM Plex Mono', ui-monospace, 'SF Mono', monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "0.08em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  full: "9999px"
components:
  button-primary:
    backgroundColor: "{colors.decision-cobalt}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0 1rem"
    height: "2.25rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 1rem"
    height: "2.25rem"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "1.5rem"
  input:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "2.25rem"
  badge:
    backgroundColor: "{colors.decision-cobalt}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
---

# Design System: Eventorch

## Overview

**Creative North Star: "The Cobalt Operations Room"**

Eventorch follows the Linear strategy, not Linear's skin: an interface that is minimal, calm, keyboard-first, and opinionated to the pixel. The work is the protagonist; the interface recedes until a decision is required.

Cool, near-achromatic neutral surfaces carry almost all of the visual weight. A single deep accent — **Decision Cobalt** — marks action, selection, and commitment, and nothing else. Success, warning, and danger hues surface only when they carry real meaning. Resting surfaces share one soft elevation (`shadow-sm`); only overlays (dialogs, popovers, tooltips) lift higher. Hairline borders divide where a heavier stroke would shout, and motion is brief and purposeful — a state change, never a spectacle.

Typography enforces the same economy: one family — Schibsted Grotesk, a calm editorial grotesque — does all the work, with hierarchy carried by size, weight, and tracking rather than a second face. The marquee title steps up to medium weight; everything operational stays regular; IBM Plex Mono handles metadata, eyebrows, timestamps, and labels.

**Key Characteristics:**

- Cool, near-achromatic neutral field with Decision Cobalt as the sole accent
- One consistent soft elevation (`shadow-sm`) for every resting card and container
- Border or shadow, never both; elevation replaces the border for separation
- Schibsted Grotesk as the single voice; IBM Plex Mono for data and metadata
- Density ladder (15/16/17px root) that keeps the smallest text legible
- Precise, quiet controls; no decorative sparkle, no emoji, no illustration noise

## Colors

A single role-based language: neutrals do the work, cobalt decides, and three support hues signal state. All values are OKLCH so perceived lightness stays predictable across light and dark modes.

### Primary

- **Decision Cobalt** (`oklch(0.5 0.19 264)`): The only accent. Reserved for actions, selection, focus, links, and active states. Its rarity is the point.
- **Cobalt Deep** (`oklch(0.44 0.18 264)`): Hover/pressed state of Decision Cobalt.
- **Cobalt Mist** (`oklch(0.94 0.035 264)`): Tinted fill behind selected rows, hover hints, and emphasis without commitment.
- **Paper (on-cobalt ink)** (`oklch(0.985 0.004 255)`): Text and icons sitting on cobalt.

### Neutral

- **Paper** (`oklch(0.985 0.004 255)`): The application background — a cool, faintly blue off-white.
- **Surface** (`oklch(0.998 0.001 255)`): Cards and raised panels; brighter than Paper so panels read against the field.
- **Surface Subtle** (`oklch(0.96 0.008 255)`): Recessed fills, secondary buttons, disabled controls.
- **Surface Hover** (`oklch(0.925 0.01 255)`): Hover fill for ghost/secondary controls and list rows.
- **Ink** (`oklch(0.225 0.018 260)`): Primary text — a blue-tinted near-black, never pure black.
- **Ink Muted** (`oklch(0.44 0.022 260)`): Secondary text, descriptions, placeholders.
- **Muted** (`oklch(0.55 0.022 260)`): Tertiary text — timestamps, captions, faintest metadata; one step lighter than Ink Muted.
- **Hairline** (`oklch(0.86 0.014 255)`): Default borders and dividers.
- **Hairline Strong** (`oklch(0.76 0.018 260)`): Input strokes and emphasized edges.

### Inverse (the permanent dark shell)

- **Inverse Surface** (`oklch(0.18 0.014 260)`): The sidebar and auth shell stay dark in both modes, giving the app a fixed anchor.
- **Inverse Ink / Muted** (`oklch(0.94 0.008 255)` / `oklch(0.72 0.018 255)`): Text on the inverse shell.
- **Inverse Cobalt** (`oklch(0.72 0.14 264)`): Accent on the inverse shell, lifted for contrast.

### Semantic

- **Success** (`oklch(0.41 0.12 150)`): Green; only where something is confirmed healthy or accepted.
- **Warning** (`oklch(0.43 0.105 75)`): Amber; only where attention is needed.
- **Danger** (`oklch(0.46 0.17 25)`): Red; only where something is wrong or destructive.

### Named Rules

**The One Accent Rule.** Decision Cobalt is used on a small fraction of any screen. It is never a decorative wash; every cobalt pixel marks something the planner can act on. If a surface starts to feel colorful, a second accent has leaked in — remove it.

**The Cool Ink Rule.** Text is never pure black (`oklch(0 0 0)`) or pure white; Ink and Paper carry a faint blue cast that keeps large text blocks from feeling harsh.

## Typography

**UI / Display Font:** Schibsted Grotesk (with Inter, system-ui fallback)
**Label/Mono Font:** IBM Plex Mono (with ui-monospace fallback)

**Character:** One family carries the whole interface. Schibsted Grotesk is a calm, editorial grotesque — neutral enough for dense operational reading, with enough character to give the wordmark and marquee title a considered voice. Hierarchy comes from size, weight, and tracking, never from adding a second face. IBM Plex Mono carries the technical, all-caps metadata.

### Hierarchy

- **Display** (Schibsted Grotesk 500, `3.5rem`/`1.1`): The one marquee/brand title. Medium weight and tight leading step it above the working surface.
- **Title** (Schibsted Grotesk 400, `2.5rem`, tight): The working-page `h1` — regular weight, quiet.
- **Headline** (Schibsted Grotesk 500–600, `1.875rem`–`1.5rem`): Section and card headings.
- **Body** (Schibsted Grotesk 400, `1rem`/`1.5`): Default copy; muted descriptions at `0.875rem` with relaxed `1.625` leading.
- **Label** (IBM Plex Mono 500–700, `0.8125rem`, `0.08em` tracking, uppercase): Eyebrows, timestamps, table metadata, and status labels.

### Named Rules

**The One Face Rule.** Schibsted Grotesk is the only text face; IBM Plex Mono appears only for data, measurement, and metadata. A second display face is a mistake — hierarchy comes from size, weight, and tracking.

**The 13px Floor Rule.** `0.8125rem` is the smallest text anywhere. The density ladder raises the root size (15px mobile → 16px desktop → 17px large display) so that floor never drops below ~12.2px rendered, even on a small phone.

## Layout

Density is governed by a root font-size ladder rather than per-element tweaks: `15px` below 1024px, `16px` at 1024px+, `17px` at 1536px+. Every `rem`-based token scales with it, so the whole interface densifies or relaxes together.

Spacing follows a 4px base rhythm via the Tailwind scale, tightened for operational density: working pages prefer compact controls (`h-9` inputs and buttons, `px-3.5` field padding) and `gap-5`/`gap-6` vertical breathing room between sections. Page headers stack on narrow screens and become a title/actions row at `sm`, with the action cluster kept at natural width (`shrink-0`) so the title column absorbs overflow. Horizontal overflow is clipped globally; minimum viewport is 320px.

## Elevation & Depth

Elevation is expressed through **one** consistent shadow level, never through a mix of border and shadow. Every resting elevated surface — cards, panels, and table containers — carries the same soft elevation (`shadow-sm`) so the whole interface reads as a single plane system. A surface uses either a hairline border **or** a shadow, never both; shadow elevation is the preferred way to separate a `surface` from the `paper` background. Stronger shadows are reserved for transient overlays (popovers, dropdowns, dialogs).

### Shadow Vocabulary

- **Surface** (`shadow-sm`, `0 1px 0 oklch(0.86 0.014 255 / 0.5), 0 2px 4px oklch(0 0 0 / 0.05)`): The one elevation for resting cards, panels, and table containers.
- **Float** (`shadow-md`, `0 1px 0 oklch(0.86 0.014 255 / 0.5), 0 8px 24px oklch(0 0 0 / 0.06)`): Raised transient surfaces — popovers and dropdowns.
- **Overlay** (`shadow-lg`, `0 18px 38px -16px oklch(0 0 0 / 0.08), 0 2px 8px oklch(0 0 0 / 0.04)`): Dialogs and large floats.

### Named Rules

**The One Elevation Rule.** All resting surfaces share a single elevation level — `shadow-sm`. A component is either bordered or shadowed, never both. Mixing `shadow-xs` and `shadow-sm` across sibling surfaces on one screen is a defect: the resting elevation level is a system constant, not a per-component choice.

## Shapes

Corners are small and consistent. Buttons use a 6px radius; inputs and cards use 8px; badges, chips, and status dots are fully round. Borders are always 1px hairlines — the system never uses thick strokes or double rules. The form language is a rectangle softened just enough to read as tappable, never pill-shaped (except chips) and never sharp-cornered.

## Components

Controls are precise and quiet: neutral by default, cobalt when they demand a decision.

### Buttons

- **Shape:** 6px radius (`rounded-md`); `text-sm`, medium weight; `gap-2` between label and icon.
- **Primary:** `Decision Cobalt` fill, `Paper` text; `h-9 px-4` default; hover `Cobalt Deep`.
- **Ghost/Secondary:** `Surface Subtle` fill, `Ink` text; hover `Surface Hover`; no shadow.
- **Outline:** 1px hairline border on the app background; hover fills `Surface Subtle`; `Accent Outline` turns the border and text cobalt on hover.
- **Focus:** 1px `ring` in cobalt, never a heavy glow.
- **Disabled:** `Surface Subtle` fill, `Ink Muted` text, `pointer-events-none`.

### Chips / Badges

- **Style:** Fully round (`rounded-full`), `text-xs` medium, `px-6 py-1.5`, hairline border, `gap-1`.
- **State:** Semantic variants use a subtle tinted fill with matching text (success/warning/danger); the default is cobalt fill with paper text; outline variants keep a transparent fill with a colored border.

### Cards / Containers

- **Corner Style:** 12px radius (`rounded-xl`).
- **Background:** `Surface`, `shadow-sm`; no border (elevation replaces the border for separation).
- **Internal Padding:** `py-6`, `px-6` for header/footer; `gap-6` between card sections.

### Inputs / Fields

- **Style:** 8px radius (`rounded-lg`), `h-9`, `shadow-sm` elevation, `text-sm`. No border — the fill and elevation separate the field from its background (Material filled style).
- **Fill:** `Surface Subtle` grey when the field sits inside a surface (card or dialog, `variant="inset"`, the default); `Surface` white when it sits directly on the app background (`variant="surface"`).
- **Focus:** A 2px cobalt ring (`ring-2 ring-primary`); selection fill is cobalt with paper text.
- **Error:** `aria-invalid` applies a subtle danger ring; no border is introduced.

### Navigation

- **Inverse shell:** The sidebar sits on `Inverse Surface` (dark) in both modes, with `Inverse Ink` text, `Inverse Muted` for secondary items, and `Inverse Cobalt` for the active item. It is the fixed, contrast-safe anchor of the app.

### Page Header (signature)

Every working page opens the same way: a small all-caps cobalt eyebrow naming the lifecycle position ("COORDINATION · MASTER PLAN"), a sans title, one sentence of muted description, and an optional action cluster on the right. This is the surface's single place to orient the planner, and it never varies.

## Icons

Icons are the interface's second language — the visual grammar that lets a planner scan instead of read. Every page and every surface uses the shared `Icon` component; a text-only screen is a defect.

- **Component:** `<Icon name='…' />` from `@eventorch/ui/lib/icons/icon` (props: `name`, `size`, `variant`, `color`, `strokeWidth`).
- **Source of truth:** `client/packages/ui/src/lib/icons/`. Names are exported from `lucide.ts` (lucide-react) and `iconsax.ts` (iconsax-react). Add any new icon there; never hand-roll an inline `<svg>`, and never use emoji or Unicode glyphs in place of a drawn icon.
- **Rendering defaults:** `size` 20, `variant` `Bulk` for Iconsax, `strokeWidth` for lucide; icons inherit `currentColor` and stay `shrink-0`.

### Named Rule

**The Icon Presence Rule (law).** Every page, view, and widget carries icon representation — buttons, nav items, empty states, page headers, list rows, summary metrics, and status all pair a label with an icon from the registry. Words are never the whole story: a surface that can only be described in text is unfinished. Icons identify and orient; they never replace a text label, and they always come from `client/packages/ui/src/lib/icons/` — never emoji, never a one-off SVG.

## Do's and Don'ts

### Do:

- **Do** divide with hairline borders (`oklch(0.86 0.014 255)`), not heavy strokes.
- **Do** reserve Decision Cobalt for action, selection, focus, and links — and nothing decorative.
- **Do** carry hierarchy through size, weight, and tracking within Schibsted Grotesk; reserve medium weight for the marquee title.
- **Do** set eyebrows, timestamps, and metadata in IBM Plex Mono uppercase with `0.08em` tracking.
- **Do** give every resting card, panel, and container the same `shadow-sm` elevation — one level across the interface.
- **Do** scale density through the root font-size ladder, and never render text below `0.8125rem`.
- **Do** place an `Icon` on every button, nav item, empty state, page header, list row, metric, and status; the icon names the thing and the label confirms it.

### Don't:

- **Don't** introduce a second accent, a rainbow palette, or gradients as decoration.
- **Don't** introduce a second text face — Schibsted Grotesk and IBM Plex Mono are the entire set.
- **Don't** add drop shadows to resting cards — they are `shadow-none`.
- **Don't** add emoji, illustration, or marketing sparkle to an operational surface.
- **Don't** ship text below the 13px floor, even in dense tables or metadata.
- **Don't** animate for delight where it would slow a task; motion is a state cue, not a show.
- **Don't** ship a page or widget whose only representation is words — a surface with no icon from `client/packages/ui/src/lib/icons/` is unfinished.
