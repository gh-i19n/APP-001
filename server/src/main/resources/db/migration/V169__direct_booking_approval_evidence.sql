ALTER TABLE eventorch.service_engagements
    ADD COLUMN direct_booking_status VARCHAR(30) NOT NULL DEFAULT 'NONE',
    ADD COLUMN direct_booking_provider_name VARCHAR(255),
    ADD COLUMN direct_booking_amount NUMERIC(20, 2),
    ADD COLUMN direct_booking_offer_document_id UUID REFERENCES event_documents(id),
    ADD COLUMN direct_booking_agreement_document_id UUID REFERENCES event_documents(id),
    ADD COLUMN direct_booking_decision_reason TEXT,
    ADD COLUMN direct_booking_reviewed_by UUID,
    ADD COLUMN direct_booking_reviewed_at TIMESTAMPTZ;

ALTER TABLE event_documents
    ADD COLUMN service_engagement_id UUID REFERENCES eventorch.service_engagements(id) ON DELETE SET NULL;

CREATE INDEX idx_event_documents_service_engagement
    ON event_documents(service_engagement_id)
    WHERE service_engagement_id IS NOT NULL;
