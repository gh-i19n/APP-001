CREATE TABLE event_tool_activations (
    id            UUID         NOT NULL PRIMARY KEY,
    event_id      UUID         NOT NULL,
    tool_id       VARCHAR(60)  NOT NULL,
    activated_by  UUID         NOT NULL,
    activated_at  TIMESTAMPTZ  NOT NULL,
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL,
    CONSTRAINT uq_event_tool UNIQUE (event_id, tool_id)
);

CREATE INDEX idx_event_tool_activations_event_id ON event_tool_activations(event_id);
