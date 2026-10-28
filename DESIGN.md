---
name: Eventorch Flat Operations System
description: A minimal, high-signal shadcn design system for operational event work.
colors:
  background: "oklch(0.985 0 0)"
  surface: "oklch(1 0 0)"
  surface-subtle: "oklch(0.97 0 0)"
  surface-hover: "oklch(0.945 0 0)"
  foreground: "oklch(0.145 0 0)"
  foreground-muted: "oklch(0.455 0 0)"
  border: "oklch(0.895 0 0)"
  border-strong: "oklch(0.78 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-hover: "oklch(0.269 0 0)"
  primary-foreground: "oklch(0.985 0 0)"
  success: "oklch(0.43 0.12 150)"
  warning: "oklch(0.49 0.075 75)"
  danger: "oklch(0.5 0.19 27)"
typography:
  title:
    fontFamily: "Geist, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.005em"
  metadata:
    fontFamily: "Geist Mono, SF Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.04em"
radius:
  sm: "4.8px"
  md: "6.4px"
  lg: "8px"
  xl: "11.2px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    border: "1px solid transparent"
    radius: "{radius.md}"
    height: "2.25rem"
  card:
    backgroundColor: "{colors.surface}"
    border: "1px solid {colors.border}"
    radius: "{radius.lg}"
    shadow: "none"
  input:
    backgroundColor: "{colors.surface}"
    border: "1px solid {colors.border-strong}"
    radius: "{radius.md}"
    height: "2.5rem"
    shadow: "none"
---

# Eventorch design system

## North star

Eventorch is a quiet operations workspace. The interface uses the flat, thin-border grammar associated with modern shadcn applications: neutral planes, crisp 1px boundaries, compact type, restrained corners, and no decorative elevation. Content and workflow state carry the hierarchy; chrome recedes.

The system is intentionally monochrome for navigation and action. Success, warning, and danger colors appear only when they communicate a real state. This makes color meaningful and keeps dense event-planning screens calm.

## Design principles

1. **Flat by default.** Every resting surface uses a fill plus a 1px border. Cards, fields, tables, headers, sidebars, and inline panels do not cast shadows.
2. **Semantic tokens only.** Components consume roles such as `background`, `surface`, `border`, `primary`, and `danger`; they never own raw palette values.
3. **One compact hierarchy.** Geist carries all product text. Geist Mono is limited to IDs, dates, timestamps, counts, and short metadata.
4. **Neutral action.** Primary actions use near-black in light mode and near-white in dark mode. Color is reserved for status and recovery.
5. **Purposeful boundaries.** Use one enclosing border for a group, then dividers inside it. Avoid cards nested inside cards.
6. **Accessible states are part of the component.** Focus, hover, active, disabled, invalid, loading, empty, and error treatments are not left to feature code.
7. **Icons orient; labels explain.** All icons come from the Eventorch registry and pair with visible text unless the action has an accessible name and is universally understood.

## Color system

### Neutral roles

- `background`: the application canvas, slightly off-white in light mode.
- `surface`: cards, menus, tables, fields, and the sidebar.
- `surface-subtle`: selected rows, secondary controls, grouped tracks, and recessed editing regions.
- `surface-hover`: hover and pressed feedback for neutral controls.
- `foreground`: headings, primary values, and high-emphasis icons.
- `foreground-muted`: descriptions, helper text, placeholders, and metadata.
- `border`: the default 1px separator.
- `border-strong`: form-control edges and emphasized boundaries.

### Action and status roles

- `primary`: the sole high-emphasis action and selected-state color. It is neutral, not decorative.
- `success`, `warning`, and `danger`: reserved for verified semantic states. Each may use its matching subtle background.
- `info-blue` is the informational accent (light-blue source and explainer surfaces). Use it sparingly so informational color keeps its meaning.
- Do not introduce additional product accents at feature level. Charts may use the five shared chart roles only when multiple series genuinely need distinction.

### Dark mode

Dark mode overrides the same semantic roles; components never branch to a second palette. Borders become translucent light edges, surfaces step up from the canvas, and primary action polarity reverses. Contrast and hierarchy must remain equivalent to light mode.

## Typography

### Families

- **Geist:** UI, headings, controls, navigation, and product copy.
- **Geist Mono:** timestamps, IDs, dates, tabular numerals, keyboard shortcuts, and compact metadata only.

### Weight contract

- `300` light: body copy, descriptions, values.
- `400` regular: the default for anything without an explicit weight, inactive navigation.
- `500` medium: buttons, labels, table headers, active navigation, metadata.
- `600` semibold: page, section, card, and dialog headings.
- `700` bold: exceptional numeric emphasis only. Do not use bold as the default heading weight.
- Do not use `800` or `900` in application UI.

### Type scale

- Page title: `text-2xl` / 24px, semibold, tight tracking.
- Marquee title: `text-3xl` / 30px, semibold; reserved for a true landing surface.
- Section title: `text-lg` / 18px, semibold.
- Card title and control label: `text-sm` / 14px, medium or semibold.
- Body: `text-sm` / 14px, regular, 1.5 line height.
- Metadata floor: `text-xs` / 13px. No product text renders smaller.

Use size and weight before color. Use uppercase only for short lifecycle eyebrows or technical metadata, never for paragraphs, buttons, or repeated card headings.

## Shape and spacing

The base radius is `0.5rem` (8px), with the shadcn multiplicative radius scale. Buttons and fields use `rounded-md`; cards and dialogs use `rounded-lg`; only large containing surfaces may use `rounded-xl`. Pills are reserved for tags, statuses, avatars, and binary switches.

Spacing follows Tailwind's 4px rhythm. Standard input controls are 40px tall; intentionally compact variants are 32px. Working sections use 16–24px internal padding, and major page regions use 24–32px separation. Mobile controls that are primary to the task should provide at least a 44px touch target even when the visible control remains compact.

## Borders and elevation

### Resting surfaces

- Cards, panels, tables, sidebars, sticky headers, form controls, segmented controls, and inline notices: `border border-border`, `shadow-none`.
- Form controls use `border-input` and strengthen to `border-ring` on focus.
- Selected groups change fill or border color; they do not rise off the page.

### Transient layers

Only content that temporarily overlaps another interaction plane may use elevation:

- Dropdowns, selects, popovers, hover cards, and navigation menus: `shadow-md` plus a 1px border.
- Dialogs, sheets, toasts, and large chart tooltips: `shadow-lg` or `shadow-xl` plus a 1px border.
- The overlay shadow communicates stacking; it must not be copied to resting feature surfaces.

Focus rings are not elevation. They are interaction indicators and use the `ring` token with a 2px low-opacity ring and a visible border change.

## Component contract

### Buttons

- Default height is 36px; `sm` is 32px and `lg` is 40px.
- Primary buttons are neutral filled controls. Secondary and outline buttons have a 1px border. Ghost and link variants have no resting container.
- Labels use medium weight. Icons use the shared registry, 16px by default, with a 2-unit gap.
- Disabled controls retain a visible boundary, reduce contrast, and use native disabled semantics.
- Link actions render as links, never as a button nested inside an anchor.

### Cards and panels

- Use one `Card` for one coherent subject. The surface is white/neutral with one hairline border and 8px radius.
- Use dividers and spacing inside a card before introducing another bordered region.
- Card headings are 14px semibold; descriptions are 14px regular and muted.

### Inputs, textareas, and selects

- Default height is 40px, radius 6.4px, 1px `input` border, 14px regular text, and no shadow. Compact variants may remain 32px tall.
- `surface` fields are white; `inset` fields use the subtle fill while keeping the border.
- Focus changes both border and ring. Invalid state changes the border to danger and keeps the error message associated with the control.
- Placeholders are muted but not italic and are never used as the only label.

### Navigation

- The default shell is light and separated from content with a right border.
- Active destinations use a subtle neutral fill, medium label weight, and `aria-current="page"`.
- Sticky headers use a bottom border. Blur may support content scrolling, but a shadow may not.
- Navigation icons use a consistent 15–16px size and inherit semantic foreground roles.

### Tables and lists

- Data tables receive one rounded outer border and row dividers.
- Headers use 13px medium muted text; cells use 14px regular text.
- Hover and selection use subtle neutral fills. Do not box each cell.

### Dialogs, sheets, menus, and toasts

- Dialogs and sheets are modal by default: focus is trapped, background interaction is blocked, Escape closes when safe, and focus returns to the trigger.
- Surfaces use one border and the appropriate transient shadow token.
- Headers and footers use dividers instead of nested cards.

## Interaction and accessibility

- Every interactive control has a visible keyboard focus state.
- Text and controls meet WCAG 2.2 AA contrast; muted text remains readable and is never faded below the semantic token.
- Do not convey status through color alone. Pair it with text and an icon.
- Preserve logical heading order, landmarks, names, descriptions, and error associations.
- Honor reduced motion. Motion is 120–180ms and limited to state transitions, disclosure, and overlay entry/exit.
- Layout must reflow at 320px, 200% zoom, and narrow mobile widths without horizontal page scrolling.
- Loading, empty, error, unauthorized, disabled, and success states use the same typography, borders, and focus rules as populated content.

## Implementation ownership

- `client/packages/ui/src/styles/variables.css` owns semantic tokens and shadcn adapters.
- `client/packages/ui/src/styles/base.css` owns global typography and native element behavior.
- `client/packages/ui/src/primitives/` owns shadcn/Radix primitives; `components/` owns reusable compositions and their complete interaction states.
- `client/packages/icons/` is the only icon source; its Tabler-backed semantic exports and typed catalogue are consumed through `@eventorch/icons`.
- `client/packages/ui/src/illustrations/` owns selected, licensed artwork for prominent page and panel states and compact status visuals in `InlineNotice`. Artwork follows semantic light/dark tokens and replaces status icons in notices; controls and navigation continue to use the shared icon registry.
- Code outside `client/packages/ui/src/components/` never imports or renders shadcn/Radix primitives. Only `client/packages/ui/src/components/` composes the private primitives into meaningful shared components; ESLint enforces the import boundary. Do not use aliases, re-exports, or pass-through wrappers to bypass it. Add a reusable product-neutral composition when none fits and migrate all consumers. Feature modules may not introduce raw color, radius, shadow, font, or focus values.
- `components.json` uses the `new-york` style, neutral base, CSS variables, and the shared UI aliases.

## Illustration selection rule

Apply this rule whenever adding or changing an illustration in any application or shared component:

1. Identify the workflow, message, and state that the artwork must support. Ready for review, approved, empty, loading, and failed are distinct states.
2. Inspect the full GitLab catalogue at `client/.illustration-library/gitlab-svgs/gallery.html` and its source assets. The components already in `client/packages/ui/src/illustrations/` are only a selected subset.
3. Reuse an imported illustration when it fits the message. If the catalogue offers a better match, adapt that artwork into `client/packages/ui/src/illustrations/`. Do not force a search, success, or generic status illustration into an unrelated context.
4. Give each adapted component a reusable, product-neutral name. Retain the upstream asset reference and MIT attribution. Use the existing semantic illustration colours for light and dark themes.
5. Import adapted artwork through `@eventorch/ui/illustrations/<name>`. Keep raw catalogue assets outside application imports and production bundles.
6. Align the illustration with the message it supports. Keep actions visually separate when the artwork belongs to the title and description. Preserve responsive layout and hide decorative artwork from assistive technology.
7. Inspect the rendered result and relevant states. If the catalogue is unavailable or has no suitable artwork, report that limitation before introducing unrelated artwork.

## Review checklist

- Every resting surface is flat and separated by a 1px semantic border.
- Shadows appear only on transient overlapping layers.
- Typography uses Geist/Geist Mono and only the approved weights.
- The screen has one clear title, one primary action per context, and no decorative panels.
- Controls expose hover, focus, active, disabled, loading, and invalid states.
- Light and dark modes use the same semantic hierarchy.
- Keyboard, zoom, reflow, contrast, reduced motion, empty/error states, and icon labeling have been checked.
- No raw color, font, radius, shadow, or one-off SVG bypasses the shared system.
