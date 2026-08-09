package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningDashboardSnapshotPort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class PlanningDashboardSnapshotAdapter implements PlanningDashboardSnapshotPort {

    private final CorporateEventPlanRepository planRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final DependencyEdgeRepository dependencyEdgeRepository;
    private final RiskItemRepository riskItemRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final CoordinationCommercialPort coordinationCommercialPort;
    private final TaskRepository taskRepository;
    private final ApprovalRepository approvalRepository;
    private final EventBudgetRepository eventBudgetRepository;
    private final BudgetLineRepository budgetLineRepository;
    private final EventTeamMemberRepository teamMemberRepository;
    private final EventClientContactRepository clientContactRepository;
    private final PlanObjectiveRepository objectiveRepository;
    private final UserRepository userRepository;

    @Override
    public Optional<SnapshotData> findByPlanId(UUID planId) {
        return planRepository.findById(planId).map(this::load);
    }

    @Override
    public Optional<SnapshotData> findByEventId(UUID eventId) {
        return planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId).map(this::load);
    }

    private SnapshotData load(CorporateEventPlan plan) {
        UUID planId = plan.getId();
        UUID eventId = plan.getEventId();
        Event event = eventId != null ? eventRepository.findById(eventId).orElse(null) : null;
        List<ServiceRequirement> services =
            serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId);
        List<DeliveryPackage> packages = coordinationCommercialPort.findPlanByEventId(eventId)
            .map(coordinationPlan -> coordinationCommercialPort.findPackagesByPlanId(coordinationPlan.getId()))
            .orElseGet(List::of);
        List<PackageDeliverable> packageDeliverables = packages.stream()
            .flatMap(deliveryPackage -> coordinationCommercialPort
                .findDeliverablesByPackageId(deliveryPackage.getId()).stream())
            .toList();
        List<Task> packageTasks = eventId == null || event == null
            ? List.of()
            : taskRepository
                .findByOrganizationIdAndEventIdAndContextType(event.getOrganizationId(), eventId, "COORDINATION")
                .stream()
                .filter(item -> "DELIVERY_PACKAGE_TASK".equals(item.getContextType()))
                .toList();
        List<BudgetLine> budgetLines = eventId == null
            ? List.of()
            : eventBudgetRepository.findByEventId(eventId)
                .map(budget -> budgetLineRepository
                    .findByEventBudgetIdOrderBySortOrderAscCreatedAtAsc(budget.getId()))
                .orElseGet(List::of);

        return new SnapshotData(
            plan,
            event,
            resolveCreatorName(event),
            eventId != null
                ? clientContactRepository.findByEventIdOrderByCreatedAtAsc(eventId)
                : List.of(),
            eventId != null
                ? teamMemberRepository.findByEventIdOrderByCreatedAtAsc(eventId)
                : List.of(),
            services,
            dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId),
            riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId),
            assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId),
            objectiveRepository.findByPlanIdOrderByPriorityAscSortOrderAsc(planId),
            eventId != null
                ? planningIssueRepository.findByEventIdOrderByCreatedAtDesc(eventId)
                : List.of(),
            packages,
            packageDeliverables,
            packageTasks,
            eventId != null
                ? approvalRepository.findByEventIdOrderByCreatedAtDesc(eventId)
                : List.of(),
            budgetLines
        );
    }

    private String resolveCreatorName(Event event) {
        if (event == null || event.getCreatedBy() == null) {
            return null;
        }
        return userRepository.findById(event.getCreatedBy())
            .map(user -> user.getFirstName() + " " + user.getLastName())
            .orElse(null);
    }
}
