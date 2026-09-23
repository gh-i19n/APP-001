package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ServiceRequirementRepository
    extends JpaRepository<ServiceRequirement, UUID>, ServiceRequirementPort {

    @Override
    default java.util.Optional<ServiceRequirement> findServiceRequirementById(UUID id) {
        return findById(id);
    }

    @Override
    default ServiceRequirement saveServiceRequirement(ServiceRequirement serviceRequirement) {
        return save(serviceRequirement);
    }

    List<ServiceRequirement> findByPlanIdOrderByCategoryAscServiceNameAsc(UUID planId);

    List<ServiceRequirement> findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(UUID planId);

    java.util.Optional<ServiceRequirement> findByPlanIdAndServiceCode(
        UUID planId, String serviceCode);

    void deleteByPlanId(UUID planId);

}
