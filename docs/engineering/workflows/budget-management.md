# Budget Estimation, Versioning & Reconciliation

## Business Problem

Event budgets evolve constantly — an early AI-assisted estimate, planner-adjusted line items, contingency buffers, and eventual actuals that need to reconcile against the original plan. The system needs to keep all of these connected without losing history.

## Technical Complexity: High

Backed by a distinct migration arc (`V100`–`V105`: `budget_estimate`, `budget_estimate_source_uob`, `budget_contingency_and_estimate_bridge`, `budget_versions`, `budget_contingency_estimate_provenance`) showing incremental schema evolution as the feature matured, plus a dedicated frontend workflow (`coordination/budget-builder/`, 11 files) covering line items, an AI estimate reference/comparison panel, an approval panel, and financial-record reconciliation.

## Engineering Concepts Demonstrated

- Versioned financial data modeling
- AI-estimate provenance tracking
- Multi-step approval workflows
- React form composition for a genuinely complex multi-part UI

## Portfolio Value

**Medium-high.** Good for a "designing versioned financial data" article; the migration history itself (`V100`→`V105`) is a nice illustration of building a feature incrementally in production rather than shipping it fully-formed.
