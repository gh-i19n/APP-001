package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ServiceRequirementRepository extends JpaRepository<ServiceRequirement, UUID> {

    List<ServiceRequirement> findByPlanIdOrderByCategoryAscServiceNameAsc(UUID planId);

    List<ServiceRequirement> findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(UUID planId);

    java.util.Optional<ServiceRequirement> findByPlanIdAndWorkstreamIdAndServiceCode(
        UUID planId, String workstreamId, String serviceCode);

    void deleteByPlanId(UUID planId);
}
