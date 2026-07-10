-- Decision-card conflict resolution (UOB refactor phase 2): a conflict
-- question stores the brief's proposed value structurally instead of only
-- inside the question sentence, so the UI can offer "use brief value"
-- without parsing prose.
ALTER TABLE eventorch.planning_issue ADD COLUMN IF NOT EXISTS proposed_value TEXT;
