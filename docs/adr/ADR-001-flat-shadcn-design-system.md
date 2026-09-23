# ADR-001: Adopt a flat, token-owned shadcn design system

## Status

Accepted for implementation on 2026-08-23 by the repository owner through the design-system refactor request.

## Context

Eventorch already uses Tailwind CSS, shadcn/New York components, Radix primitives, and a shared `@eventorch/ui` package. Its prior visual rules mixed shadow-separated cards, filled fields, a permanently dark sidebar, large display typography, and feature-level surface classes. That made the UI drift away from the requested minimal reference and left the same visual decision spread across shared primitives and feature views.

The refactor must preserve the existing component and icon boundaries, support light and dark modes, remain usable in dense operational workflows, and avoid a second component library or a dependency migration.

## Decision

The shared UI package is the single owner of the visual system:

- Semantic CSS variables own color, typography, radius, motion, and elevation.
- Shadcn compatibility roles map directly to those Eventorch tokens.
- Geist and Geist Mono are loaded once from the shared package and consumed by every Next.js app.
- Resting surfaces use tone plus a 1px semantic border and no shadow.
- Only transient overlapping layers use `shadow-md` through `shadow-xl`.
- Primary actions and selection are neutral; success, warning, and danger retain semantic color.
- The default sidebar is a light surface with a right border; dark mode overrides the same roles.
- Shared controls own their hover, focus, disabled, invalid, and open states.
- Dialogs and sheets are modal by default so focus and background interaction follow Radix's accessible behavior.
- Feature modules may compose shared primitives but may not introduce raw visual values or independent elevation rules.

No backend contracts, data models, authorization rules, or public API behavior change.

## Alternatives

### Keep the cobalt and shadow system, then restyle individual screens

This would minimize shared changes but preserve competing visual languages and require repeated feature-level work. It was rejected because the user's outcome is a complete system refactor.

### Replace the shared package with newly generated shadcn files

This would closely track the upstream registry but would overwrite Eventorch wrappers, icon integration, custom variants, and behavior relied on across three apps. It was rejected because the repository already has a mature shared library and the safer migration is to align its contracts in place.

### Remove all shadows, including overlays

This is maximally flat but weakens the stacking cue for menus and dialogs. It was rejected in favor of overlay-only elevation, which keeps resting pages flat while preserving a clear temporary interaction plane.

## Consequences

### Positive

- One token edit now updates all applications and primitives.
- Resting surfaces share a consistent, minimal visual grammar.
- Feature-level legacy shadows degrade safely to flat surfaces while migration completes.
- Shared focus, invalid, disabled, and modal behavior is more consistent.
- The system remains compatible with the existing shadcn/Radix architecture.

### Negative

- Screens that encoded hierarchy primarily through shadow now depend on correct border grouping.
- The neutral primary treatment reduces visible brand color; product identity must come from content, typography, and the Eventorch mark.
- A broad visual change requires representative browser review across the event workspace, forms, tables, menus, dialogs, and dark mode.

## Delivery

1. Replace foundation tokens, font loading, radius scale, and elevation vocabulary.
2. Refactor shared buttons, cards, fields, navigation, tables, overlays, and typography.
3. Convert feature-level resting shadows to semantic borders.
4. Update `DESIGN.md` and shadcn configuration.
5. Run lint, type checks, tests, production build, and representative browser verification.

The change is reversible by restoring the previous token file and component class contracts; it does not require data migration or deployment coordination.
