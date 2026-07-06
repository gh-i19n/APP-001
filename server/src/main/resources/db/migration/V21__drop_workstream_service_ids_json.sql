-- V21__drop_workstream_service_ids_json.sql
-- Workstream-service link is now sourced exclusively from
-- service_requirement.workstream_id. The redundant blob is removed.

ALTER TABLE eventorch.workstreams DROP COLUMN IF EXISTS service_ids_json;
