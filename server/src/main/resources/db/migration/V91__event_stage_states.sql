-- 5C lifecycle stage states (ADR-014): Concept → Coordination → Control →
-- Culmination → Closeout. Each stage carries its own status. The V64 phase
-- columns remain untouched (applied migrations are immutable) but are
-- superseded; the stage model is the source of truth from Wave 1 onward.
ALTER TABLE eventorch.events
    ADD COLUMN concept_stage_status      VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    ADD COLUMN coordination_stage_status VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    ADD COLUMN control_stage_status      VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    ADD COLUMN culmination_stage_status  VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    ADD COLUMN closeout_stage_status     VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED';

-- Map the legacy per-phase states onto the 5C stages:
--   PLANNING     → Concept + Coordination (old planning covered both)
--   COORDINATION → Control (old war-room governance)
--   EVENT_DAY    → Culmination
--   POST_EVENT   → Closeout
--   PROMOTION    → not a stage (marketing is a Coordination workstream)
UPDATE eventorch.events
SET
    concept_stage_status = CASE planning_phase_status
        WHEN 'ACTIVE'    THEN 'IN_PROGRESS'
        WHEN 'COMPLETED' THEN 'COMPLETE'
        ELSE 'NOT_STARTED'
    END,
    coordination_stage_status = CASE planning_phase_status
        WHEN 'ACTIVE'    THEN 'IN_PROGRESS'
        WHEN 'COMPLETED' THEN 'COMPLETE'
        ELSE 'NOT_STARTED'
    END,
    control_stage_status = CASE coordination_phase_status
        WHEN 'ACTIVE'    THEN 'IN_PROGRESS'
        WHEN 'COMPLETED' THEN 'COMPLETE'
        ELSE 'NOT_STARTED'
    END,
    culmination_stage_status = CASE event_day_phase_status
        WHEN 'ACTIVE'    THEN 'IN_PROGRESS'
        WHEN 'COMPLETED' THEN 'COMPLETE'
        ELSE 'NOT_STARTED'
    END,
    closeout_stage_status = CASE post_event_phase_status
        WHEN 'ACTIVE'    THEN 'IN_PROGRESS'
        WHEN 'COMPLETED' THEN 'COMPLETE'
        ELSE 'NOT_STARTED'
    END;
