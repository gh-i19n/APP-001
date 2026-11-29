-- Schedule phases are derived from delivery dates and the event's inclusive
-- start/end dates. A missing event anchor or incomplete delivery window stays
-- visibly unscheduled instead of being silently treated as before the event.

ALTER TABLE eventorch.delivery_packages
    ALTER COLUMN schedule_window DROP NOT NULL;

ALTER TABLE eventorch.service_engagements
    ALTER COLUMN schedule_window DROP NOT NULL;

UPDATE eventorch.delivery_packages p
SET schedule_window = CASE
    WHEN p.target_start_date IS NULL
        OR p.target_end_date IS NULL
        OR e.start_date IS NULL
        OR e.end_date IS NULL THEN NULL
    WHEN p.target_end_date < e.start_date THEN 'PRE_EVENT'
    WHEN p.target_start_date > e.end_date THEN 'POST_EVENT'
    WHEN p.target_start_date >= e.start_date
        AND p.target_end_date <= e.end_date THEN 'EVENT_DAY'
    ELSE 'HYBRID'
END
FROM eventorch.events e
WHERE e.id = p.event_id;

UPDATE eventorch.service_engagements s
SET schedule_window = CASE
    WHEN s.target_delivery_date IS NULL
        OR e.start_date IS NULL
        OR e.end_date IS NULL THEN NULL
    WHEN s.target_delivery_date < e.start_date THEN 'PRE_EVENT'
    WHEN s.target_delivery_date > e.end_date THEN 'POST_EVENT'
    ELSE 'EVENT_DAY'
END
FROM eventorch.delivery_packages p
JOIN eventorch.events e ON e.id = p.event_id
WHERE p.id = s.delivery_package_id;
