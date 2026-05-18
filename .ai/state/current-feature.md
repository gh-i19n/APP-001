# Current Feature Context

**Feature Name**: Mobile planning graph workspace
**Status**: Complete
**Started**: 2026-05-18T19:05:00+01:00

## Goal

Make the Planning Graph usable for mobile planners by turning the workspace into a review-first
mobile experience while preserving the desktop fixed inspector sidebar.

## Scope

- Use the shared mobile breakpoint hook.
- Keep the desktop graph/sidebar behavior unchanged.
- Add mobile Review/Graph tabs.
- Make Review the default mobile workspace.
- Show selected service/dependency insight below the mobile graph.
- Verify frontend typecheck, targeted lint, and diff checks.

## Acceptance Criteria

- [x] Mobile users see a review-first planning workspace.
- [x] Mobile graph is available as a separate tab.
- [x] Tapping graph nodes/edges opens planner insight content below the graph.
- [x] Desktop keeps the fixed toggleable sidebar layout.
- [x] Frontend typecheck, targeted lint, and diff checks pass.

## Outcome

The Planning Graph now branches by viewport. Desktop retains the full graph canvas with the fixed
toggleable planning sidebar. Mobile opens into a compact Review tab powered by the same planning
panel content, with a separate Graph tab for canvas exploration. Tapping a service or dependency on
mobile keeps the graph visible and displays the selected planner insight below the canvas.
