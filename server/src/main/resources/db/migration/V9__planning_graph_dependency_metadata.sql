-- ============================================================================
-- V9__planning_graph_dependency_metadata.sql
-- Adds semantic metadata needed for planning graph blueprint output.
-- ============================================================================

ALTER TABLE eventorch.dependencies
    ADD COLUMN IF NOT EXISTS critical BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS reason TEXT;
