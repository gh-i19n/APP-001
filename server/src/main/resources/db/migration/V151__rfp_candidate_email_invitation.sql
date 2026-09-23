ALTER TABLE eventorch.rfp_candidates
    ADD COLUMN invitation_token_hash VARCHAR(64),
    ADD COLUMN invitation_expires_at TIMESTAMPTZ,
    ADD COLUMN invitation_opened_at TIMESTAMPTZ,
    ADD COLUMN response_note TEXT;

CREATE UNIQUE INDEX uq_rfp_candidate_invitation_token_hash
    ON eventorch.rfp_candidates(invitation_token_hash)
    WHERE invitation_token_hash IS NOT NULL;
