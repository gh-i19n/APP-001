# Architectural Decision Records

This is a curated, human-facing extract of Eventorch's real ADR history, sourced verbatim from `.ai/memory/decisions.md` (the project's internal, AI-agent-facing decision log). Nothing here is invented or reconstructed after the fact — these are the actual decisions, options considered, and consequences as recorded at the time.

The set below is not exhaustive (the internal log has 15 entries spanning May–July 2026); these are the ones most worth a portfolio reader's or interviewer's time — either because they're currently in force, or because the *sequence* of superseded decisions tells a better story than the final state alone.

| ADR | Title | Date | Status |
|---|---|---|---|
| [014](./ADR-014-5c-lifecycle-application-model.md) | The 5C event lifecycle is the application model | 2026-07-09 | **Accepted — current** |
| [013-backend](./ADR-013-backend-layer-discipline.md) | Backend layer discipline — thin controllers, application service ownership, pure extraction engines | 2026-06-13 | **Accepted — current** |
| [015](./ADR-015-multi-recipient-approval.md) | Multi-recipient `Approval` settlement rule | 2026-07-19 | **Accepted — current** |
| [006](./ADR-006-ai-as-interpreter-not-authority.md) | Treat Plan Agent AI as structured interpreter, not execution authority | 2026-05-22 | **Accepted — current** |
| [013-product](./ADR-013-product-event-operating-workspace-superseded.md) | Event operating workspace is the canonical product strategy | 2026-06-14 | Superseded by ADR-014 |
| [012](./ADR-012-lifecycle-plugin-team-superseded.md) | Event lifecycle, plugin architecture, and team dimension | 2026-06-09 | Superseded by ADR-013/014 |
| [007](./ADR-007-phase-context-split-superseded.md) | Split planning, coordination, and execution into distinct phase contexts | 2026-05-23 | Superseded by ADR-012 |

**Note on ADR numbering**: two unrelated decisions both carry the number 013 — a product-strategy ADR dated 2026-06-14 (superseded) and a backend-architecture ADR dated 2026-06-13 (still in force). This is a real quirk in the project's own history, preserved here rather than silently renumbered, and each file is disambiguated in its filename (`013-product` vs `013-backend`).

## Why the superseded ones are included

ADR-007 → ADR-012 → ADR-013 (product) → ADR-014 is a genuine, four-decision evolution of the same underlying question — "what is the application's core structural model?" — each one discarding real, partially-built work in favor of a better answer. See [`engineering-stories.md`](../engineering-stories.md) for the narrative version of this sequence.
