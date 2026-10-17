ALTER TABLE eventorch.risk_items
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN source_kind VARCHAR(40),
    ADD COLUMN source_key VARCHAR(240),
    ADD COLUMN source_id UUID,
    ADD COLUMN affected_package_id UUID,
    ADD COLUMN owner_user_id UUID,
    ADD COLUMN evidence TEXT,
    ADD COLUMN trigger_condition TEXT,
    ADD COLUMN review_due_date DATE,
    ADD COLUMN decision_reason TEXT,
    ADD COLUMN confidence VARCHAR(10),
    ADD COLUMN source_fingerprint VARCHAR(64),
    ADD COLUMN last_observed_at TIMESTAMPTZ;

UPDATE eventorch.risk_items
SET source_kind = CASE WHEN risk_code IS NULL THEN 'PLANNER' ELSE 'GENERATED' END;

ALTER TABLE eventorch.risk_items
    ADD CONSTRAINT chk_risk_status CHECK (status IN
        ('CANDIDATE','ACTIVE','TREATING','MONITORING','ESCALATED','REALIZED','ACCEPTED','CLOSED','DISMISSED')),
    ADD CONSTRAINT chk_risk_confidence CHECK (confidence IS NULL OR confidence IN ('LOW','MEDIUM','HIGH'));

CREATE UNIQUE INDEX idx_risk_plan_source_key
    ON eventorch.risk_items(plan_id, source_key) WHERE source_key IS NOT NULL;
CREATE INDEX idx_risk_plan_status_review
    ON eventorch.risk_items(plan_id, status, review_due_date);
CREATE INDEX idx_risk_affected_package
    ON eventorch.risk_items(affected_package_id) WHERE affected_package_id IS NOT NULL;

CREATE TABLE eventorch.risk_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    risk_item_id UUID NOT NULL REFERENCES eventorch.risk_items(id) ON DELETE CASCADE,
    actor_user_id UUID NOT NULL,
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_risk_decisions_item_created
    ON eventorch.risk_decisions(risk_item_id, created_at DESC);
