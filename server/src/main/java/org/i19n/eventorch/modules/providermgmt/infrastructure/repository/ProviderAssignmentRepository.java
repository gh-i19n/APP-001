package org.i19n.eventorch.modules.providermgmt.infrastructure.repository;

import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProviderAssignmentRepository extends JpaRepository<ProviderAssignment, UUID> {

    List<ProviderAssignment> findByServiceRequirementIdOrderByAssignedAtDesc(UUID serviceRequirementId);

    List<ProviderAssignment> findByProviderIdOrderByAssignedAtDesc(UUID providerId);

    Optional<ProviderAssignment> findByServiceRequirementIdAndProviderId(UUID serviceRequirementId, UUID providerId);
}
