ALTER TABLE eventorch.coordination_plans
    ADD COLUMN dependency_setup_status VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    ADD COLUMN dependency_suggestions_json TEXT;

ALTER TABLE eventorch.coordination_plans
    ADD CONSTRAINT chk_coordination_dependency_setup_status
    CHECK (dependency_setup_status IN (
        'NOT_STARTED', 'DEFERRED', 'IN_PROGRESS', 'AI_REVIEW', 'COMPLETED'
    ));

ALTER TABLE eventorch.service_dependencies
    ADD COLUMN blocking BOOLEAN NOT NULL DEFAULT TRUE;
