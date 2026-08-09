-- Coordination work and outputs now live under delivery packages.
-- Applied migrations remain immutable; this forward migration removes the
-- retired tables after all active read paths moved to Task and
-- PackageDeliverable.
DROP TABLE IF EXISTS eventorch.service_tasks CASCADE;
DROP TABLE IF EXISTS eventorch.deliverables CASCADE;
