-- Existing decisions remain intact. NULL identifies links needing explicit scope review.
ALTER TABLE eventorch.package_dependencies ADD COLUMN handoff_details jsonb;
ALTER TABLE eventorch.service_dependencies ADD COLUMN handoff_details jsonb;

COMMENT ON COLUMN eventorch.package_dependencies.handoff_details IS
    'Reviewed preparation handoff or whole-package sequence, source evidence and reviewer. NULL retains legacy decisions pending review.';
COMMENT ON COLUMN eventorch.service_dependencies.handoff_details IS
    'Reviewed preparation handoff, source evidence and reviewer. Service handoffs never imply whole-package scheduling.';
