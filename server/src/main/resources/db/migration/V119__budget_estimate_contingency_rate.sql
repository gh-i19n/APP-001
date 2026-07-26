-- Contingency must always be factored into a budget estimate -- previously
-- nothing forced the AI to propose a contingency line, so whether the estimate
-- carried one was pure chance. The rate (e.g. 0.10 for 10%) is now chosen by
-- the planner when generating the estimate and persisted here so a later
-- planner edit of the draft can re-enforce the same floor without needing the
-- rate resupplied on every request.
ALTER TABLE eventorch.budget_estimates
    ADD COLUMN contingency_rate NUMERIC(5, 4);
