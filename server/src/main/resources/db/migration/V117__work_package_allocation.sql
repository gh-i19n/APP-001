-- Lets a budget line be decomposed into the services it actually pays for.
--
-- A budget line is money baselined at a control account. A service is the work
-- package that spends part of it. Until now a service could point at its funding
-- line but could not say how much of it was its own, so a line holding five
-- services was a single opaque figure and per-service variance was not computable.
--
-- Nullable on purpose, and distinct from zero: NULL means "not yet costed", zero
-- means "costed at nothing". Collapsing the two would make an undecomposed line
-- indistinguishable from one deliberately given no money.
ALTER TABLE eventorch.service_requirements
    ADD COLUMN allocated_amount NUMERIC(20, 2);

-- The bridge's idempotency is application-level only: it reads existing refs and
-- then writes inside one transaction, so two concurrent seed calls could both
-- import the same estimate line. This index does not prevent that on its own, but
-- it makes the lookup that guards it cheap enough to stay on the hot path.
CREATE INDEX idx_budget_lines_source_estimate_ref
    ON eventorch.budget_lines (source_estimate_ref)
    WHERE source_estimate_ref IS NOT NULL;
