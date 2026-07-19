-- Provenance for contingency amounts merged in by the estimate->budget bridge
-- (see BudgetEstimateBridgeService): an estimate line labeled "Contingency"
-- is treated as the reserve, not an ordinary spendable line, and is merged
-- into event_budgets.contingency_amount instead of becoming a BudgetLine.
-- This column makes that merge idempotent the same way budget_lines.
-- source_estimate_ref does for ordinary lines.

ALTER TABLE event_budgets
    ADD COLUMN contingency_source_estimate_ref VARCHAR(255);
