-- A dependency is followed through by the package that must enable the next
-- package. Decisions remain inside one package and preserve their resolution.
ALTER TABLE eventorch.package_dependencies
    ADD COLUMN owner_package_member_id UUID;

UPDATE eventorch.package_dependencies dependency
SET owner_package_member_id = (
    SELECT member.id
    FROM eventorch.package_team_members member
    WHERE member.delivery_package_id = dependency.predecessor_package_id
      AND member.active = TRUE
      AND member.authority_role IN ('ACCOUNTABLE', 'RESPONSIBLE')
    ORDER BY CASE member.authority_role WHEN 'ACCOUNTABLE' THEN 1 ELSE 2 END,
             member.assigned_at,
             member.id
    LIMIT 1
)
WHERE dependency.owner_package_member_id IS NULL;

ALTER TABLE eventorch.package_dependencies
    ADD CONSTRAINT fk_dependency_owner_package_member
    FOREIGN KEY (owner_package_member_id, predecessor_package_id)
    REFERENCES eventorch.package_team_members(id, delivery_package_id)
    ON DELETE RESTRICT;

CREATE INDEX idx_package_dependencies_owner
    ON eventorch.package_dependencies(owner_package_member_id)
    WHERE owner_package_member_id IS NOT NULL;

CREATE TABLE eventorch.package_decisions (
    id UUID PRIMARY KEY,
    delivery_package_id UUID NOT NULL
        REFERENCES eventorch.delivery_packages(id) ON DELETE CASCADE,
    owner_package_member_id UUID NOT NULL,
    title VARCHAR(240) NOT NULL,
    context TEXT,
    due_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    resolution TEXT,
    resolved_by UUID REFERENCES eventorch.users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_decision_owner_package_member
        FOREIGN KEY (owner_package_member_id, delivery_package_id)
        REFERENCES eventorch.package_team_members(id, delivery_package_id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_package_decision_resolution
        CHECK (
            (status = 'OPEN' AND resolution IS NULL AND resolved_at IS NULL)
            OR
            (status IN ('DECIDED', 'WAIVED') AND resolution IS NOT NULL AND resolved_at IS NOT NULL)
        )
);

CREATE INDEX idx_package_decisions_package_status
    ON eventorch.package_decisions(delivery_package_id, status, due_date);

CREATE INDEX idx_package_decisions_owner
    ON eventorch.package_decisions(owner_package_member_id, status, due_date);
