-- Budget engine, Coordination stage:
--   1. First-class contingency on the event budget. Summary reads
--      Subtotal (sum of line allocations) + Contingency = Grand total; draws
--      against contingency are BUDGET_CHANGE financial records flagged with
--      funding_source = 'CONTINGENCY' and are validated against the remaining
--      contingency when they become APPROVED.
--   2. Provenance for the estimate->budget bridge: budget lines seeded from an
--      approved Concept budget estimate carry the estimate line's reference so
--      the import is idempotent (re-runs skip refs that already exist and
--      never overwrite planner edits).

ALTER TABLE event_budgets
    ADD COLUMN contingency_amount NUMERIC(20, 2);

ALTER TABLE financial_records
    ADD COLUMN funding_source VARCHAR(20) NOT NULL DEFAULT 'BUDGET';

ALTER TABLE budget_lines
    ADD COLUMN source_estimate_ref VARCHAR(255);
