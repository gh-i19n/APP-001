package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Application-layer storage port for Coordination plan generation.
 *
 * The generation use case needs to load and persist several aggregates in one
 * transaction. This port keeps that orchestration in the application layer while
 * hiding the Spring Data repositories inside an infrastructure adapter.
 */
public interface CorporatePlanGenerationStore {

    /** Loads the plan aggregate that generation or planner editing will mutate. */
    Optional<CorporateEventPlan> findPlanById(UUID planId);

    /** Saves the plan after generation metadata, status, or readiness fields change. */
    CorporateEventPlan savePlan(CorporateEventPlan plan);

    /** Loads the event aggregate that owns the locked Concept baseline. */
    Optional<Event> findEventById(UUID eventId);

    /** Saves event-level projections such as the generated service count. */
    Event saveEvent(Event event);

    /** Lists active workstreams in planner display order. */
    List<Workstream> findActiveWorkstreams(UUID planId);

    /** Lists all workstreams, including archived rows, for uniqueness checks. */
    List<Workstream> findWorkstreamsByPlanId(UUID planId);

    /** Loads a single workstream for editing or archive validation. */
    Optional<Workstream> findWorkstreamById(UUID workstreamId);

    /** Saves a workstream after generation or planner edits. */
    Workstream saveWorkstream(Workstream workstream);

    /** Deletes generated workstreams before rebuilding from a new Concept baseline. */
    void deleteWorkstreamsByPlanId(UUID planId);

    /** Lists every service row for catalog matching, including inactive rows. */
    List<ServiceRequirement> findServicesForCatalog(UUID planId);

    /** Lists active service requirements in planner display order. */
    List<ServiceRequirement> findActiveServices(UUID planId);

    /** Loads one service requirement by id. */
    Optional<ServiceRequirement> findServiceById(UUID serviceRequirementId);

    /** Finds a service by the workstream/code pair used by catalog toggles. */
    Optional<ServiceRequirement> findServiceByPlanWorkstreamAndCode(UUID planId, String workstreamId,
            String serviceCode);

    /** Saves one service requirement after generation or planner editing. */
    ServiceRequirement saveService(ServiceRequirement serviceRequirement);

    /** Saves a batch of service requirements after a workstream archive move. */
    List<ServiceRequirement> saveServices(List<ServiceRequirement> serviceRequirements);

    /** Deletes generated service requirements before rebuilding the generated plan. */
    void deleteServicesByPlanId(UUID planId);

    /** Lists dependency edges in stable graph order. */
    List<DependencyEdge> findDependencyEdges(UUID planId);

    /** Loads a single dependency edge for deletion validation. */
    Optional<DependencyEdge> findDependencyEdgeById(UUID dependencyId);

    /** Saves a dependency edge after deterministic generation or planner creation. */
    DependencyEdge saveDependencyEdge(DependencyEdge dependencyEdge);

    /** Deletes one dependency edge. */
    void deleteDependencyEdge(DependencyEdge dependencyEdge);

    /** Deletes generated dependency edges before rebuilding the graph. */
    void deleteDependencyEdgesByPlanId(UUID planId);

    /** Lists risk items in the order shown to planners. */
    List<RiskItem> findRiskItems(UUID planId);

    /** Saves a generated risk item. */
    RiskItem saveRiskItem(RiskItem riskItem);

    /**
     * Deletes one catalog-derived risk the refreshed baseline no longer produces.
     *
     * Regeneration prunes derived risks individually rather than clearing the plan,
     * because risks a planner raised from an open brief question carry no risk code
     * and are referenced by their OpenItemServiceConversion record.
     */
    void deleteRiskItem(RiskItem riskItem);

    /** Deletes generated risk items before rebuilding from catalog templates. */
    void deleteRiskItemsByPlanId(UUID planId);

    /** Deletes generated objectives before replacing them with refreshed objectives. */
    void deleteObjectivesByPlanId(UUID planId);

    /** Saves one generated planning objective. */
    PlanObjective saveObjective(PlanObjective objective);
}
