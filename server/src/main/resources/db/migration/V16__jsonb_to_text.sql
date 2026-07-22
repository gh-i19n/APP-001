-- ============================================================================
-- V16__jsonb_to_text.sql
-- Change JSONB columns to TEXT to avoid Hibernate String → JSONB binding errors.
-- ============================================================================

ALTER TABLE eventorch.extraction_results
    ALTER COLUMN parsed_json TYPE TEXT;

ALTER TABLE eventorch.corporate_event_plans
    ALTER COLUMN secondary_subtypes TYPE TEXT,
    ALTER COLUMN normalized_schema_json TYPE TEXT,
    ALTER COLUMN generated_plan_json TYPE TEXT;

ALTER TABLE eventorch.service_requirements
    ALTER COLUMN dependencies_json TYPE TEXT;
