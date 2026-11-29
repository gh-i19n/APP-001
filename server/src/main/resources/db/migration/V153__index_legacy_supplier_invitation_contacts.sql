CREATE INDEX idx_rfp_candidates_unclaimed_invitation_contact
    ON eventorch.rfp_candidates (lower(trim(contact_email)), lower(trim(provider_name)))
    WHERE supplier_organization_id IS NULL AND invited_at IS NOT NULL;
