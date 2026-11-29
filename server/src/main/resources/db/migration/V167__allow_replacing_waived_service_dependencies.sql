ALTER TABLE eventorch.service_dependencies
    DROP CONSTRAINT uq_service_dependency_edge;

CREATE UNIQUE INDEX uq_unwaived_service_dependency_edge
    ON eventorch.service_dependencies(
        coordination_plan_id,
        predecessor_service_id,
        successor_service_id
    )
    WHERE status <> 'WAIVED';
