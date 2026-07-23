package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkstreamRepository extends JpaRepository<Workstream, UUID> {

    List<Workstream> findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(UUID planId);

    List<Workstream> findByPlanIdOrderByPriorityAscNameAsc(UUID planId);

    void deleteByPlanId(UUID planId);
}
