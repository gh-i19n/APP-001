package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.WorkstreamLookupPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkstreamRepository extends JpaRepository<Workstream, UUID>, WorkstreamLookupPort {

    List<Workstream> findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(UUID planId);

    List<Workstream> findByPlanIdOrderByPriorityAscNameAsc(UUID planId);

    void deleteByPlanId(UUID planId);

    Optional<Workstream> findByPlanIdAndWorkstreamCode(UUID planId, String workstreamCode);

    @Override
    default Optional<Workstream> findWorkstreamById(UUID workstreamId) {
        return findById(workstreamId);
    }

    /**
     * Tries both stored code forms. Plan generation writes
     * "workstream-venue-and-space" while the catalog modal writes the bare slug,
     * and a service may hold either, so a single-form lookup would silently miss.
     */
    @Override
    default Optional<Workstream> findWorkstreamByPlanAndCode(UUID planId, String workstreamCode) {
        if (workstreamCode == null || workstreamCode.isBlank()) {
            return Optional.empty();
        }
        String bare = workstreamCode.startsWith("workstream-")
            ? workstreamCode.substring("workstream-".length())
            : workstreamCode;
        return findByPlanIdAndWorkstreamCode(planId, workstreamCode)
            .or(() -> findByPlanIdAndWorkstreamCode(planId, bare))
            .or(() -> findByPlanIdAndWorkstreamCode(planId, "workstream-" + bare));
    }
}
