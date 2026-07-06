CREATE TABLE financial_records (
    id                      UUID          NOT NULL PRIMARY KEY,
    event_budget_id         UUID          NOT NULL REFERENCES event_budgets(id) ON DELETE CASCADE,
    budget_line_id          UUID          NOT NULL REFERENCES budget_lines(id) ON DELETE CASCADE,
    service_requirement_id  UUID,
    proposal_id             UUID,
    parent_record_id        UUID          REFERENCES financial_records(id) ON DELETE SET NULL,
    record_type             VARCHAR(30)   NOT NULL,
    status                  VARCHAR(30)   NOT NULL,
    amount                  NUMERIC(20, 2) NOT NULL,
    reference               VARCHAR(120),
    description             TEXT,
    effective_date          DATE,
    due_date                DATE,
    created_by              UUID,
    approved_by             UUID,
    approved_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ   NOT NULL,
    updated_at              TIMESTAMPTZ   NOT NULL,
    CONSTRAINT chk_financial_record_amount
        CHECK (record_type = 'BUDGET_CHANGE' OR amount >= 0)
);

CREATE INDEX idx_financial_records_budget
    ON financial_records(event_budget_id, created_at DESC);
CREATE INDEX idx_financial_records_line
    ON financial_records(budget_line_id, created_at DESC);
CREATE INDEX idx_financial_records_service
    ON financial_records(service_requirement_id);
CREATE UNIQUE INDEX uq_financial_commitment_proposal
    ON financial_records(proposal_id)
    WHERE record_type = 'COMMITMENT' AND proposal_id IS NOT NULL;
