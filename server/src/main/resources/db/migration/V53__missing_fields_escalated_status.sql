ALTER TABLE eventorch.missing_fields
DROP CONSTRAINT IF EXISTS missing_fields_status_check;

ALTER TABLE eventorch.missing_fields
ADD CONSTRAINT missing_fields_status_check CHECK (
    status IN (
        'OPEN',
        'RESOLVED',
        'DISMISSED',
        'ESCALATED'
    )
);