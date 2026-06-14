package org.i19n.eventorch.modules.providermgmt.infrastructure.repository;

import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderAssignmentRepository
    extends JpaRepository<ProviderAssignment, UUID>, ProviderAssignmentPort {

    @Override
    List<ProviderAssignment> findByServiceRequirementIdOrderByAssignedAtDesc(UUID serviceRequirementId);

    @Override
    List<ProviderAssignment> findByProviderIdOrderByAssignedAtDesc(UUID providerId);

    @Override
    Optional<ProviderAssignment> findByServiceRequirementIdAndProviderId(UUID serviceRequirementId, UUID providerId);

    @Override
    Optional<ProviderAssignment> findByInvitationId(UUID invitationId);

    @Override
    default Optional<ProviderAssignment> findAssignmentById(UUID assignmentId) {
        return findById(assignmentId);
    }

    @Override
    default ProviderAssignment saveAssignment(ProviderAssignment assignment) {
        return save(assignment);
    }
}
