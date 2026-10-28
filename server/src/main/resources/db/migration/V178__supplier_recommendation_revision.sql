-- Internal award review does not alter received supplier proposals or issued scope.
ALTER TABLE eventorch.procurement_rfps
    ADD COLUMN recommendation_return_reason TEXT,
    ADD COLUMN recommendation_returned_by UUID,
    ADD COLUMN recommendation_returned_at TIMESTAMPTZ;
