-- Records how much of the contingency reserve came from the imported estimate.
--
-- Without this the bridge could not tell a planner's own reserve from the
-- estimate's contribution, so re-importing a regenerated estimate added its
-- figure on top of the figure the previous import had already added. An estimate
-- regenerated three times tripled the reserve, and nothing surfaced it -- the
-- number simply looked larger than the planner expected.
--
-- Knowing the estimate's portion makes a re-import a replacement of that portion
-- while leaving whatever the planner set by hand untouched.
ALTER TABLE eventorch.event_budgets
    ADD COLUMN contingency_from_estimate NUMERIC(20, 2);

-- Existing budgets that already imported a contingency line: the reserve they
-- hold came from that import, because nothing else wrote it. Attributing it to
-- the estimate means the next re-import replaces it rather than stacking on it.
-- Budgets with no import provenance are left NULL and treated as entirely the
-- planner's own.
UPDATE eventorch.event_budgets
SET contingency_from_estimate = contingency_amount
WHERE contingency_source_estimate_ref IS NOT NULL
  AND contingency_amount IS NOT NULL;
