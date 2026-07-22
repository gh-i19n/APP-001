ALTER TABLE corporate_event_plans
    ADD COLUMN IF NOT EXISTS audience_profile TEXT,
    ADD COLUMN IF NOT EXISTS audience_segments_json TEXT;
