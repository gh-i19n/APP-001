-- ADR-020 makes Concept commercial authority and Coordination package
-- commercial evidence the only active financial model. The former event-level
-- budget, budget-line, budget-version, and financial-record tables have no
-- supported runtime owner anymore.
ALTER TABLE eventorch.service_requirements
    DROP COLUMN IF EXISTS budget_line_id,
    DROP COLUMN IF EXISTS budget_line_ids_json;

DROP TABLE IF EXISTS eventorch.financial_records CASCADE;
DROP TABLE IF EXISTS eventorch.budget_versions CASCADE;
DROP TABLE IF EXISTS eventorch.budget_lines CASCADE;
DROP TABLE IF EXISTS eventorch.event_budgets CASCADE;
