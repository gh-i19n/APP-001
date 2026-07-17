-- US-034: add risk conversion support to the open_item_service_conversions audit table.
-- 1. service_requirement_id and conversion_mode become nullable (risks have neither).
-- 2. risk_item_id references the newly created RiskItem.
-- 3. target_type CHECK extended to include RISK.
-- 4. Cross-field ref check: SERVICE_REQUIREMENT/CONSTRAINT require service_requirement_id;
--    RISK requires risk_item_id.
ALTER TABLE eventorch.open_item_service_conversions
ALTER COLUMN service_requirement_id
DROP NOT NULL,
ALTER COLUMN conversion_mode
DROP NOT NULL,
ADD COLUMN risk_item_id UUID REFERENCES eventorch.risk_items (id) ON DELETE CASCADE;

ALTER TABLE eventorch.open_item_service_conversions
DROP CONSTRAINT open_item_conversion_target_type_check;

ALTER TABLE eventorch.open_item_service_conversions
ADD CONSTRAINT open_item_conversion_target_type_check CHECK (
    target_type IN (
        'SERVICE_REQUIREMENT',
        'CONSTRAINT',
        'RISK'
    )
);

ALTER TABLE eventorch.open_item_service_conversions
ADD CONSTRAINT open_item_conversion_target_ref_check CHECK (
    (
        target_type IN (
            'SERVICE_REQUIREMENT',
            'CONSTRAINT'
        )
        AND service_requirement_id IS NOT NULL
    )
    OR (
        target_type = 'RISK'
        AND risk_item_id IS NOT NULL
    )
);

CREATE INDEX idx_open_item_conversion_risk ON eventorch.open_item_service_conversions (risk_item_id)
WHERE
    risk_item_id IS NOT NULL;