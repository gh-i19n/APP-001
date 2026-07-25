package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CorporatePlanGenerationStore;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Infrastructure adapter for the Coordination generation storage port.
 *
 * Spring Data repositories stay in infrastructure, while the application
 * service talks to the use-case-shaped port. That preserves the hexagonal
 * dependency direction without changing the underlying persistence model.
 */
@Component
@RequiredArgsConstructor
public class CorporatePlanGenerationStoreAdapter implements CorporatePlanGenerationStore {

    private final CorporateEventPlanRepository planRepository;
    private final WorkstreamRepository workstreamRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final DependencyEdgeRepository dependencyEdgeRepository;
    private final RiskItemRepository riskItemRepository;
    private final EventRepository eventRepository;
    private final PlanObjectiveRepository objectiveRepository;

    /** Delegates plan lookup to the Spring Data repository. */
    @Override
    public Optional<CorporateEventPlan> findPlanById(UUID planId) {
        return planRepository.findById(planId);
    }

    /** Delegates plan persistence to the Spring Data repository. */
    @Override
    public CorporateEventPlan savePlan(CorporateEventPlan plan) {
        return planRepository.save(plan);
    }

    /** Delegates event lookup to the Spring Data repository. */
    @Override
    public Optional<Event> findEventById(UUID eventId) {
        return eventRepository.findById(eventId);
    }

    /** Delegates event persistence to the Spring Data repository. */
    @Override
    public Event saveEvent(Event event) {
        return eventRepository.save(event);
    }

    /** Delegates active workstream listing to the Spring Data repository. */
    @Override
    public List<Workstream> findActiveWorkstreams(UUID planId) {
        return workstreamRepository.findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(planId);
    }

    /** Delegates full workstream listing to the Spring Data repository. */
    @Override
    public List<Workstream> findWorkstreamsByPlanId(UUID planId) {
        return workstreamRepository.findByPlanIdOrderByPriorityAscNameAsc(planId);
    }

    /** Delegates workstream lookup to the Spring Data repository. */
    @Override
    public Optional<Workstream> findWorkstreamById(UUID workstreamId) {
        return workstreamRepository.findById(workstreamId);
    }

    /** Delegates workstream persistence to the Spring Data repository. */
    @Override
    public Workstream saveWorkstream(Workstream workstream) {
        return workstreamRepository.save(workstream);
    }

    /** Delegates workstream cleanup to the Spring Data repository. */
    @Override
    public void deleteWorkstreamsByPlanId(UUID planId) {
        workstreamRepository.deleteByPlanId(planId);
        workstreamRepository.flush();
    }

    /** Delegates full service listing to the Spring Data repository. */
    @Override
    public List<ServiceRequirement> findServicesForCatalog(UUID planId) {
        return serviceRequirementRepository.findByPlanIdOrderByCategoryAscServiceNameAsc(planId);
    }

    /** Delegates active service listing to the Spring Data repository. */
    @Override
    public List<ServiceRequirement> findActiveServices(UUID planId) {
        return serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId);
    }

    /** Delegates service lookup to the Spring Data repository. */
    @Override
    public Optional<ServiceRequirement> findServiceById(UUID serviceRequirementId) {
        return serviceRequirementRepository.findById(serviceRequirementId);
    }

    /** Delegates catalog-code service lookup to the Spring Data repository. */
    @Override
    public Optional<ServiceRequirement> findServiceByPlanWorkstreamAndCode(UUID planId, String workstreamId,
            String serviceCode) {
        return serviceRequirementRepository.findByPlanIdAndWorkstreamIdAndServiceCode(planId, workstreamId,
                serviceCode);
    }

    /** Delegates service persistence to the Spring Data repository. */
    @Override
    public ServiceRequirement saveService(ServiceRequirement serviceRequirement) {
        return serviceRequirementRepository.save(serviceRequirement);
    }

    /** Delegates batch service persistence to the Spring Data repository. */
    @Override
    public List<ServiceRequirement> saveServices(List<ServiceRequirement> serviceRequirements) {
        return serviceRequirementRepository.saveAll(serviceRequirements);
    }

    /** Delegates service cleanup to the Spring Data repository. */
    @Override
    public void deleteServicesByPlanId(UUID planId) {
        serviceRequirementRepository.deleteByPlanId(planId);
        serviceRequirementRepository.flush();
    }

    /** Delegates dependency listing to the Spring Data repository. */
    @Override
    public List<DependencyEdge> findDependencyEdges(UUID planId) {
        return dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId);
    }

    /** Delegates dependency lookup to the Spring Data repository. */
    @Override
    public Optional<DependencyEdge> findDependencyEdgeById(UUID dependencyId) {
        return dependencyEdgeRepository.findById(dependencyId);
    }

    /** Delegates dependency persistence to the Spring Data repository. */
    @Override
    public DependencyEdge saveDependencyEdge(DependencyEdge dependencyEdge) {
        return dependencyEdgeRepository.save(dependencyEdge);
    }

    /** Delegates dependency deletion to the Spring Data repository. */
    @Override
    public void deleteDependencyEdge(DependencyEdge dependencyEdge) {
        dependencyEdgeRepository.delete(dependencyEdge);
    }

    /** Delegates dependency cleanup to the Spring Data repository. */
    @Override
    public void deleteDependencyEdgesByPlanId(UUID planId) {
        dependencyEdgeRepository.deleteByPlanId(planId);
        dependencyEdgeRepository.flush();
    }

    /** Delegates risk listing to the Spring Data repository. */
    @Override
    public List<RiskItem> findRiskItems(UUID planId) {
        return riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId);
    }

    /** Delegates risk persistence to the Spring Data repository. */
    @Override
    public RiskItem saveRiskItem(RiskItem riskItem) {
        return riskItemRepository.save(riskItem);
    }

    /** Delegates risk cleanup to the Spring Data repository. */
    @Override
    public void deleteRiskItemsByPlanId(UUID planId) {
        riskItemRepository.deleteByPlanId(planId);
        riskItemRepository.flush();
    }

    /** Deletes a single derived risk, leaving planner-raised risks in place. */
    @Override
    public void deleteRiskItem(RiskItem riskItem) {
        riskItemRepository.delete(riskItem);
    }

    /** Delegates objective cleanup to the Spring Data repository. */
    @Override
    public void deleteObjectivesByPlanId(UUID planId) {
        objectiveRepository.deleteByPlanId(planId);
        objectiveRepository.flush();
    }

    /** Delegates objective persistence to the Spring Data repository. */
    @Override
    public PlanObjective saveObjective(PlanObjective objective) {
        return objectiveRepository.save(objective);
    }
}
