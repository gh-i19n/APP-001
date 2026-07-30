package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.PlanPatchPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PlanPatchRepository extends JpaRepository<PlanPatch, UUID>, PlanPatchPort {
    @Override
    default PlanPatch savePatch(PlanPatch patch) {
        return save(patch);
    }

    List<PlanPatch> findByEventIdOrderByCreatedAtDesc(UUID eventId);
    List<PlanPatch> findByBatchIdAndStatusNot(UUID batchId, PlanPatch.PatchStatus status);

    @Override
    List<PlanPatch> findByIssueId(UUID issueId);
}
