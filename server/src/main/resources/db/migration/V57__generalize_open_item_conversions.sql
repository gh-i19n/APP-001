-- Generalize open_item_service_conversions to support constraint conversions.
-- target_type distinguishes SERVICE_REQUIREMENT (original) from CONSTRAINT (US-033).
-- constraint_entry_id is the UUID of the specific constraint entry added to constraints_json.
ALTER TABLE eventorch.open_item_service_conversions
ADD COLUMN target_type VARCHAR(32) NOT NULL DEFAULT 'SERVICE_REQUIREMENT',
ADD COLUMN constraint_entry_id UUID;

ALTER TABLE eventorch.open_item_service_conversions
ADD CONSTRAINT open_item_conversion_target_type_check CHECK (
    target_type IN (
        'SERVICE_REQUIREMENT',
        'CONSTRAINT'
    )
);