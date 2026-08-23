---
target: "http://localhost:3003/events"
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
timestamp: 2026-08-17T16-27-18Z
slug: localhost-events
---
# Critique — Events Portfolio (/events)

Method: dual-agent (A: ux-product-designer · B: general)

Target: http://localhost:3003/events — source: client/apps/eventorch-app/src/modules/events/_views/catalog/event-list.tsx

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Skeleton, error+retry, pagination, pressed filter state present; no success toast, no result count |
| 2 | Match System / Real World | 3 | Natural domain language; "Control/Culmination/Closeout" unexplained |
| 3 | User Control and Freedom | 3 | Clear filters, dialog cancel exist; no undo after destructive confirm |
| 4 | Consistency and Standards | 3 | Cohesive components; empty-state title `<div>` vs sibling `<h3>` |
| 5 | Error Prevention | 3 | Lifecycle-gated close/delete excellent; always-visible red button is mild mis-prevention |
| 6 | Recognition Rather Than Recall | 3 | Everything labeled; stage meanings still require recall |
| 7 | Flexibility and Efficiency | 2 | No accelerators beyond notifications alt+T; no type-to-filter, no bulk actions |
| 8 | Aesthetic and Minimalist Design | 3 | Quiet, spec-faithful; red "Close event" per row + 5x repetition are noise |
| 9 | Error Recovery | 3 | Retry + next-step + empty-state actions; no undo path |
| 10 | Help and Documentation | 1 | data-tour hooks exist but nothing user-visible; no help link, no stage tooltips |
| Total | | 27/40 | Acceptable (top of band) |

## Design Specificity Verdict

LLM: Half Eventorch, half interchangeable SaaS. Language is authored (5-stage lifecycle vocabulary, lifecycle-gated close->delete dialog, "e Event|orch" wordmark); composition is the default SaaS-operations template. Character lives in words and data-logic, not layout.

Deterministic scan: detector ran clean — 0 findings over 9 files in _views/catalog (exit 0). Browser: no JS/runtime errors, no failed requests (all 200/304); one a11y advisory — search input lacks id/name. Issues are design problems, not mechanical defects.

Overlays: detect.js overlay not injected (skipped in evidence pass); mutation injection confirmed possible. Screenshots at /tmp/opencode/events-desktop.png and events-mobile.png.

## Overall Impression

Disciplined, spec-faithful surface; cobalt obeyed to the pixel, Fraunces once, close/delete dialog is excellent. But the page's stated job ("what needs a decision") is the last and quietest thing you see. Biggest opportunity: make triage the hero, not the directory.

## What's Working

1. Lifecycle-gated close->cancel->delete dialog (label/icon/confirm/copy adapt to status; reassures data survives until explicit delete).
2. Signal folding in "Needs attention" (four risk types -> one row, priority-sorted, respects <=4 working-memory limit).
3. Spec discipline (Fraunces once, Inter Tight body, JetBrains Mono numerals, cobalt ~oklch 0.5 0.19 264, hairline borders, flat at rest).

## Priority Issues

[P1] Risk signals buried and visually demoted. "Needs attention" is third pulse widget, below fold, same weight/amber as informational "Coming up"; date-risk flagged non-critical. Fix: move to first pulse slot, distinct treatment for critical, top-of-page banner. Command: /impeccable layout (+ clarify).

[P1] Seven lifecycle stages as seven always-on filter buttons. 7 visible options at one decision point; four abstract C-words undefined. Fix: segmented control/dropdown with counts + one-line stage definitions. Command: /impeccable distill.

[P2] Empty-state titles render as <div>. EmptyTitle in empty.tsx is a <div>; "Your queue is clear" has no heading vs sibling <h3>. Fix: emit heading level in widget context. Command: /impeccable audit -> /impeccable harden.

[P2] Destructive "Close event" on every row, permanently. Red-outline destructive style though non-destructive; out-competes row's real action. Fix: overflow/kebab or reveal on hover/focus. Command: /impeccable quieter.

[P2] Touch targets 32-36px on mobile. Filter pills 32px, search 36px, below 44px thumb floor. Fix: >=44px on touch viewports, stack filters on mobile. Command: /impeccable adapt.

## Persona Red Flags

Alex (power user): 7-button filter group, no keyboard accelerator/type-to-filter/per-stage counts; one shortcut on surface (alt+T).

Sam (a11y): "Your queue is clear" title is <div> (empty.tsx:63); Concept and Culmination pills identical blue.

Casey (mobile): 32px pills, 36px search, under thumb floor; "Create event" CTA at top of long scroll.

## Minor Observations

- Stage filter client-side over current 20-item page; search server-side over portfolio (event-list.tsx:223-228) -> false "no matches" at >20 events.
- "Planning setup" (totalServices === 0) unexplained.
- Search input lacks id/name.

## Questions to Consider

- What if the portfolio landed on a single prioritized "next decision" instead of a directory?
- Should the serif be spent on a felt moment rather than a marquee title?
- Seven always-on stage filters, or stage as row metadata with one dropdown filter?
