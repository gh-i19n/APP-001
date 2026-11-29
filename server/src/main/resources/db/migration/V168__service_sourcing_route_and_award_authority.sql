ALTER TABLE eventorch.service_engagements
    ADD COLUMN sourcing_route VARCHAR(30) NOT NULL DEFAULT 'UNDECIDED',
    ADD COLUMN fulfilment_reference TEXT;

UPDATE eventorch.service_engagements service
SET sourcing_route = 'RFP'
WHERE EXISTS (
    SELECT 1 FROM eventorch.procurement_rfps rfp
    WHERE rfp.service_engagement_id = service.id
);

-- Existing progressed services without an RFP used an arrangement outside this workflow.
UPDATE eventorch.service_engagements
SET sourcing_route = 'OTHER_ARRANGEMENT'
WHERE sourcing_route = 'UNDECIDED'
  AND lifecycle_status IN ('AWARDED', 'CONTRACTED', 'IN_DELIVERY', 'DELIVERED', 'ACCEPTED', 'CLOSED');

ALTER TABLE eventorch.procurement_rfps
    ADD COLUMN award_approved_by UUID,
    ADD COLUMN award_approved_at TIMESTAMPTZ;

-- Retain earlier valid links when an invitation is retried. A failed SMTP call can
-- still have delivered its message, so replacing the one candidate hash alone
-- would strand that recipient.
CREATE TABLE eventorch.rfp_invitation_links (
    token_hash VARCHAR(64) PRIMARY KEY,
    candidate_id UUID NOT NULL REFERENCES eventorch.rfp_candidates(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_rfp_invitation_links_candidate
    ON eventorch.rfp_invitation_links(candidate_id);
