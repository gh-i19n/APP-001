-- Event coverage is operational meaning, not a delivery date calculation.
-- Clear date-derived service phases from V175 so planners can declare the
-- coverage each service actually provides; package coverage is aggregated.
ALTER TABLE eventorch.service_engagements
    ALTER COLUMN schedule_window DROP DEFAULT,
    ALTER COLUMN schedule_window DROP NOT NULL;

ALTER TABLE eventorch.delivery_packages
    ALTER COLUMN schedule_window DROP DEFAULT,
    ALTER COLUMN schedule_window DROP NOT NULL;

UPDATE eventorch.service_engagements
SET schedule_window = NULL;

UPDATE eventorch.delivery_packages
SET schedule_window = NULL;

CREATE OR REPLACE FUNCTION eventorch.refresh_delivery_package_event_coverage(
    package_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    active_service_count BIGINT;
    unclassified_service_count BIGINT;
    distinct_phase_count BIGINT;
    shared_phase VARCHAR(20);
    derived_coverage VARCHAR(20);
BEGIN
    PERFORM 1
    FROM eventorch.delivery_packages
    WHERE id = package_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT
        COUNT(*),
        COUNT(*) FILTER (WHERE schedule_window IS NULL),
        COUNT(DISTINCT schedule_window),
        MIN(schedule_window)
    INTO active_service_count, unclassified_service_count, distinct_phase_count, shared_phase
    FROM eventorch.service_engagements
    WHERE delivery_package_id = package_id
      AND active = TRUE;

    derived_coverage := CASE
        WHEN active_service_count = 0 OR unclassified_service_count > 0 THEN NULL
        WHEN distinct_phase_count = 1 THEN shared_phase
        ELSE 'HYBRID'
    END;

    UPDATE eventorch.delivery_packages
    SET schedule_window = derived_coverage
    WHERE id = package_id
      AND schedule_window IS DISTINCT FROM derived_coverage;
END;
$$;

CREATE OR REPLACE FUNCTION eventorch.sync_delivery_package_event_coverage()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM eventorch.refresh_delivery_package_event_coverage(OLD.delivery_package_id);
        RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE'
       AND OLD.delivery_package_id IS DISTINCT FROM NEW.delivery_package_id THEN
        -- Moving a service can touch two package rows. Lock them in a stable
        -- order so concurrent moves in opposite directions cannot deadlock.
        IF OLD.delivery_package_id < NEW.delivery_package_id THEN
            PERFORM eventorch.refresh_delivery_package_event_coverage(OLD.delivery_package_id);
            PERFORM eventorch.refresh_delivery_package_event_coverage(NEW.delivery_package_id);
        ELSE
            PERFORM eventorch.refresh_delivery_package_event_coverage(NEW.delivery_package_id);
            PERFORM eventorch.refresh_delivery_package_event_coverage(OLD.delivery_package_id);
        END IF;
        RETURN NEW;
    END IF;

    PERFORM eventorch.refresh_delivery_package_event_coverage(NEW.delivery_package_id);
    RETURN NEW;
END;
$$;

CREATE TRIGGER service_engagement_event_coverage_sync
AFTER INSERT OR UPDATE OR DELETE
ON eventorch.service_engagements
FOR EACH ROW
EXECUTE FUNCTION eventorch.sync_delivery_package_event_coverage();
