package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    java.util.Optional<ServiceRequirement> findByPlanIdAndWorkstreamIdAndServiceCode(
        UUID planId, String workstreamId, String serviceCode);

    void deleteByPlanId(UUID planId);

    @Modifying
    @Query("UPDATE ServiceRequirement s SET s.budgetLineId = NULL WHERE s.budgetLineId = :budgetLineId")
    void clearBudgetLineId(@Param("budgetLineId") UUID budgetLineId);
}
