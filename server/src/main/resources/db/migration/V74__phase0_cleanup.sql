-- ============================================================================
-- V74__phase0_cleanup.sql
-- Phase 0: Drop legacy tables, add org_type, remove deprecated columns
-- ============================================================================

-- 0. Remove FK constraints from provider_invitations pointing to services
ALTER TABLE IF EXISTS eventorch.provider_invitations
    DROP CONSTRAINT IF EXISTS provider_invitations_service_id_fkey;

-- 1. Drop deprecated services-related tables (replaced by service_requirements + dependency_edges)
DROP TABLE IF EXISTS eventorch.dependencies CASCADE;
DROP TABLE IF EXISTS eventorch.service_deliverables CASCADE;
DROP TABLE IF EXISTS eventorch.services CASCADE;

-- 2. Drop old blueprint review items (superseded by planning issue resolution engine)
DROP TABLE IF EXISTS eventorch.blueprint_review_items CASCADE;

-- 3. Drop old budget lines (budget now tracked via Event.planning_budget)
DROP TABLE IF EXISTS eventorch.budget_lines CASCADE;

-- 4. Remove deprecated JSON columns from events (migrated to structured tables)
ALTER TABLE eventorch.events
    DROP COLUMN IF EXISTS planning_team_json,
    DROP COLUMN IF EXISTS client_contacts_json;

-- 5. Add organization type for three-sided access control (PLANNER_ORG, CLIENT_ORG, VENDOR_ORG)
ALTER TABLE eventorch.organizations
    ADD COLUMN IF NOT EXISTS org_type VARCHAR(20) NOT NULL DEFAULT 'PLANNER_ORG';

-- 6. Make provider_invitations.service_id nullable (FK to services is gone);
--    add service_requirement_id for the new architecture
ALTER TABLE eventorch.provider_invitations
    ALTER COLUMN service_id DROP NOT NULL;

ALTER TABLE eventorch.provider_invitations
    ADD COLUMN IF NOT EXISTS service_requirement_id UUID;
