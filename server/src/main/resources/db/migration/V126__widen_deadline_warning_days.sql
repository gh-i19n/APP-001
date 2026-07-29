-- V61 declared deadline_warning_days as SMALLINT, but the JPA entity
-- (UserNotificationPreference.deadlineWarningDays) is a plain int, which
-- Hibernate maps to INTEGER. Schema validation on boot compares the live
-- column type against the entity mapping and fails on the mismatch, so
-- widen the column to INTEGER instead of editing the applied V61 migration.
ALTER TABLE user_notification_preferences
    DROP CONSTRAINT IF EXISTS user_notification_preferences_deadline_warning_days_check;

ALTER TABLE user_notification_preferences
    ALTER COLUMN deadline_warning_days TYPE INTEGER;

ALTER TABLE user_notification_preferences
    ADD CONSTRAINT user_notification_preferences_deadline_warning_days_check
        CHECK (deadline_warning_days BETWEEN 1 AND 7);
