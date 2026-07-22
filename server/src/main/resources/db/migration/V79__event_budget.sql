CREATE TABLE event_budgets (
    id            UUID         NOT NULL PRIMARY KEY,
    event_id      UUID         NOT NULL UNIQUE,
    total_amount  NUMERIC(20, 2),
    currency      VARCHAR(10)  NOT NULL DEFAULT 'GBP',
    status        VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
    notes         TEXT,
    created_at    TIMESTAMPTZ  NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL
);

CREATE TABLE budget_lines (
    id               UUID          NOT NULL PRIMARY KEY,
    event_budget_id  UUID          NOT NULL REFERENCES event_budgets(id) ON DELETE CASCADE,
    label            VARCHAR(255)  NOT NULL,
    category         VARCHAR(100),
    capability_type  VARCHAR(60),
    workstream_id    UUID,
    allocated_amount NUMERIC(20, 2) NOT NULL DEFAULT 0,
    sort_order       INT           NOT NULL DEFAULT 0,
    notes            TEXT,
    created_at       TIMESTAMPTZ   NOT NULL,
    updated_at       TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_budget_lines_event_budget_id ON budget_lines(event_budget_id);

ALTER TABLE service_requirements
    ADD COLUMN budget_line_id UUID REFERENCES budget_lines(id) ON DELETE SET NULL;
