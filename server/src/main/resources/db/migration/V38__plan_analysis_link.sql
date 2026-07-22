ALTER TABLE eventorch.corporate_event_plans
    ADD COLUMN IF NOT EXISTS analysis_id UUID REFERENCES eventorch.brief_analyses(id),
    ADD COLUMN IF NOT EXISTS event_summary TEXT;

CREATE INDEX IF NOT EXISTS idx_plans_analysis
    ON eventorch.corporate_event_plans(analysis_id);
