ALTER TABLE service_engagements
    ADD COLUMN schedule_window VARCHAR(20) NOT NULL DEFAULT 'PRE_EVENT';
