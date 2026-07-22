# Plan Readiness / Coordination Gate

## Business Problem

Before a plan moves from Concept into Coordination (where real vendor commitments and budget spend start), planners need a trustworthy answer to "is this plan actually ready?" — not a vague progress bar, but a specific list of what's missing and how severe each gap is.

## Technical Complexity: High

`PlanReadinessEvaluator` evaluates six independent readiness groups (plan foundation, service scope, accountability, operational control, risk & decisions, commercial baseline) against a large aggregated context object, each producing blocker- or warning-severity checks, rolling up to a tri-state verdict. `ProgressCalculator` provides the underlying weighted-progress math (priority-weighted rollup from service → workstream → plan) that readiness and every progress bar in the UI both depend on — a single canonical source, enforced by the repo-wide rule in [ADR-013-backend](../decisions/ADR-013-backend-layer-discipline.md) against parallel ad-hoc progress formulas.

## Engineering Concepts Demonstrated

- Business-rule engines as pure stateless components
- Weighted scoring algorithms
- Gate/checklist UX patterns
- "Preview without persisting" design (`planProgressWithStatusOverrides`)

## Portfolio Value

**Medium-high.** Good technical-article material on designing a business-rule engine that stays canonical instead of forking into divergent copies, and a clean example of computation-with-no-side-effects design.
