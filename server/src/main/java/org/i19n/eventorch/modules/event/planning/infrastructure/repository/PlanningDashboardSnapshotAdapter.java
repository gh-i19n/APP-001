package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningDashboardSnapshotPort;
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
    private final WorkstreamRepository workstreamRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final DependencyEdgeRepository dependencyEdgeRepository;
    private final RiskItemRepository riskItemRepository;
    private final PlannerAssumptionRepository assumptionRepository;
    private final EventRepository eventRepository;
    private final PlanningIssueRepository planningIssueRepository;
    private final ServiceTaskRepository serviceTaskRepository;
    private final DeliverableRepository deliverableRepository;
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
            workstreamRepository.findByPlanIdAndArchivedFalseOrderByPriorityAscNameAsc(planId),
            services,
            dependencyEdgeRepository.findByPlanIdOrderByFromNodeAsc(planId),
            riskItemRepository.findByPlanIdOrderByLikelihoodDescImpactDesc(planId),
            assumptionRepository.findByPlanIdOrderByCreatedAtAsc(planId),
            objectiveRepository.findByPlanIdOrderByPriorityAscSortOrderAsc(planId),
            eventId != null
                ? planningIssueRepository.findByEventIdOrderByCreatedAtDesc(eventId)
                : List.of(),
            services.stream()
                .flatMap(service -> serviceTaskRepository
                    .findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(service.getId())
                    .stream())
                .toList(),
            services.stream()
                .flatMap(service -> deliverableRepository
                    .findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(service.getId())
                    .stream())
                .toList(),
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
