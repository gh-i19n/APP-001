package org.i19n.eventorch.modules.providermgmt.application.port;

import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderAssignmentPort {
    List<ProviderAssignment> findByServiceRequirementIdOrderByAssignedAtDesc(
        UUID serviceRequirementId
    );

    List<ProviderAssignment> findByProviderIdOrderByAssignedAtDesc(UUID providerId);

    Optional<ProviderAssignment> findByServiceRequirementIdAndProviderId(
        UUID serviceRequirementId,
        UUID providerId
    );

    Optional<ProviderAssignment> findByInvitationId(UUID invitationId);

    Optional<ProviderAssignment> findAssignmentById(UUID assignmentId);

    ProviderAssignment saveAssignment(ProviderAssignment assignment);
}
