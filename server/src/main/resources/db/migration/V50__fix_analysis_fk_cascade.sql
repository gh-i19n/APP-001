ALTER TABLE eventorch.corporate_event_plans
    DROP CONSTRAINT IF EXISTS corporate_event_plans_analysis_id_fkey;

ALTER TABLE eventorch.corporate_event_plans
    ADD CONSTRAINT corporate_event_plans_analysis_id_fkey
    FOREIGN KEY (analysis_id) REFERENCES eventorch.brief_analyses(id) ON DELETE SET NULL;
