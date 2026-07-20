-- ============================================================================
-- V13__drop_legacy_tables.sql
-- Drop old task/resource/actor/notification/audit tables from V1 that are
-- no longer referenced by any entity or service in the current codebase.
-- ============================================================================

DROP TABLE IF EXISTS eventorch.resource_assignments CASCADE;

DROP TABLE IF EXISTS eventorch.task_assignments CASCADE;

DROP TABLE IF EXISTS eventorch.notifications CASCADE;

DROP TABLE IF EXISTS eventorch.notification_preferences CASCADE;

DROP TABLE IF EXISTS eventorch.audit_records CASCADE;

DROP TABLE IF EXISTS eventorch.schedules CASCADE;

DROP TABLE IF EXISTS eventorch.tasks CASCADE;

DROP TABLE IF EXISTS eventorch.event_resources CASCADE;

DROP TABLE IF EXISTS eventorch.resources CASCADE;

DROP TABLE IF EXISTS eventorch.resource_types CASCADE;

DROP TABLE IF EXISTS eventorch.actors CASCADE;