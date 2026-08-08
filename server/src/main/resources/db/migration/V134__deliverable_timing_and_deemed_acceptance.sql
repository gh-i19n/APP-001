-- Slice 2 (award -> delivery -> acceptance): give each package deliverable a
-- timing profile, a deemed-acceptance window config, and an acceptance-method
-- audit column. Defaults backfill every existing row safely: pre-event timing,
-- deemed-acceptance on, a 5-day window, and no acceptance method yet.
ALTER TABLE package_deliverables
    ADD COLUMN timing_profile VARCHAR(20) NOT NULL DEFAULT 'PRE_EVENT',
    ADD COLUMN submitted_at TIMESTAMPTZ,
    ADD COLUMN deemed_acceptance_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN deemed_acceptance_days INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN acceptance_method VARCHAR(20);
