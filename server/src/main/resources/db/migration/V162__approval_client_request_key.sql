ALTER TABLE approvals
    ADD COLUMN client_request_key UUID;

CREATE UNIQUE INDEX uq_approval_event_client_request_key
    ON approvals (event_id, client_request_key)
    WHERE client_request_key IS NOT NULL;
