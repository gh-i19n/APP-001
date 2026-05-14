# Current Feature Context

**Feature Name**: Sidebar Icon-Collapse Layout Fix
**Status**: Complete (loop done, awaiting user manual browser verification)
**Started**: 2026-05-14T03:05:00+01:00
**Completed**: 2026-05-14T03:35:00+01:00

## Final Outcome
Routed the custom planner sidebar through the shared `packages/ui` `Sidebar*` primitives so the existing `group-data-[collapsible=icon]:*` CSS handles label fade-out and button shrink. Two files changed:
- `client/apps/eventorch-app/src/modules/events/components/orchestration-sidebar-slots.tsx` — gates the organizer fallback line on `useSidebar().state` so it no longer overflows the 4rem rail.
- `client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx` — rewritten onto `SidebarGroup` / `SidebarGroupLabel` / `SidebarMenuButton(tooltip=...)`. Footer `BlueprintLockButton` swaps between full-width primary `Button` (expanded) and icon-only `SidebarMenuButton` (collapsed). Stage caption hidden in icon mode.

Verifications: `pnpm --filter eventorch typecheck` ✅, targeted ESLint `--max-warnings=0` ✅. Manual browser verification still owed.

## Prompt Intent
The application sidebar uses `collapsible="icon"` (variant `floating`, width `4rem` collapsed). When collapsed, the rail breaks: the event name is truncated to "Ac...", the section label shows as "PLANNIN" (mid-word cut), the "Stage: Planning" caption and the full-width "Lock Blueprint" CTA stay visible and overflow the 4rem rail. Goal: make the entire sidebar render cleanly in icon-only mode, matching the same pattern the `NavMain` primitive already follows (icons + tooltips, labels hidden via `group-data-[collapsible=icon]:hidden`).

## Diagnosis (Planner)
Two custom components ignore the `useSidebar()` collapsed state and render expanded-mode markup unconditionally:

1. **`OrchestrationSidebarHeader`** — renders an organizer `FallbackValue` line beneath the `EventSwitcher`. The EventSwitcher itself already hides its label block, but the trailing organizer paragraph is always shown. That is the "Ac…" you see at the top of the rail.
   - File: `client/apps/eventorch-app/src/modules/events/components/orchestration-sidebar-slots.tsx:14-25`

2. **`EventSidebarContent`** — bypasses the shadcn `Sidebar*` primitives and renders raw `<nav>` + `<Link>` markup. Consequence:
   - The "Planning" / "Coordination" / "Execution" section label keeps rendering (truncated to "PLANNIN") — the primitive `SidebarGroupLabel` would auto-hide via `group-data-[collapsible=icon]:opacity-0`.
   - The `NavLink` rows render with `text-xs` labels and a left border indicator; nothing shrinks for the 4rem rail and the labels overflow.
   - The footer renders either a "Stage: Planning" caption or a full-width `Button` with the text "Lock Blueprint" — both blow up the rail.
   - File: `client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx`

## Acceptance Criteria
- AC-1: When sidebar is collapsed, the rail shows only icons (event logo, stage-section links, lifecycle icons, lock icon when applicable). No truncated words ("Ac…", "PLANNIN", "Stage: Planning").
- AC-2: Every icon in collapsed mode has a right-side tooltip with the full label (matching the existing `SidebarMenuButton tooltip` pattern used in `NavMain`).
- AC-3: Active route highlighting is preserved in both modes.
- AC-4: Expanded mode is unchanged visually (regression-free).
- AC-5: No raw style values added; all colours/spacing/typography come from existing tokens / Tailwind utilities mapped to tokens.
- AC-6: No new packages installed.
- AC-7: Components remain in their own files; new sub-components (if any) are extracted per the "Separate frontend components by default" pattern.
- AC-8: Keyboard a11y: tooltip-enabled buttons are focusable; `aria-current="page"` set on the active link.

## Files to Modify
- `client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx` — rewrite using `SidebarGroup` / `SidebarGroupLabel` / `SidebarMenu` / `SidebarMenuItem` / `SidebarMenuButton` (with `tooltip`) for the stage-link list; rebuild the footer to swap between expanded (Button with label) and collapsed (icon-only Button + tooltip) forms.
- `client/apps/eventorch-app/src/modules/events/components/orchestration-sidebar-slots.tsx` — read `useSidebar().state`, hide the organizer line and reset wrapper spacing when `state === 'collapsed'`. Keep markup minimal.

## Out of Scope
- Behaviour of the mobile sheet sidebar (already handled by `Sheet` variant).
- Restyling the shared `packages/ui/components/sidebar.tsx` primitive — it already supports the collapsed pattern correctly.
- Changing the choice of `collapsible="icon"` or `variant="floating"`.

## Verification Plan
- `pnpm --filter eventorch typecheck`
- `pnpm exec eslint client/apps/eventorch-app/src/modules/events/components/event-sidebar-content.tsx client/apps/eventorch-app/src/modules/events/components/orchestration-sidebar-slots.tsx --max-warnings=0`
- Manual: load `/events/:id/planning`, toggle the sidebar with the rail/keyboard shortcut, confirm only icons + tooltips visible when collapsed; same for `/coordination` and `/execution`; confirm "Lock Blueprint" still works expanded and renders as icon+tooltip collapsed.

## Previous Feature
(see previous section in the file's prior version — preserved on next checkpoint)