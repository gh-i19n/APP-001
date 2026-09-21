package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

/**
 * Builds the package-centred Coordination workspace from preloaded aggregates.
 * This is a read application service, not a calculation subsystem.
 */
@Service
@RequiredArgsConstructor
public class CoordinationCommercialQueryService {

    private static final String PACKAGE_TASK = "DELIVERY_PACKAGE_TASK";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final CommercialPositionCalculator positionCalculator;
    private final TenantContext tenantContext;

    /** Returns the complete commercial workspace without creating missing state. */
    @Transactional(readOnly = true)
    public Workspace getWorkspace(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        CommercialGuardrail guardrail =
            commercialPort.findGuardrailByEventId(event.getId()).orElse(null);
        CoordinationPlan plan = commercialPort.findPlanByEventId(event.getId()).orElse(null);
        CommercialBudget budget =
            commercialPort.findBudgetByEventId(event.getId()).orElse(null);
        List<PackageAllocation> allocations = budget == null
            ? List.of()
            : commercialPort.findActiveAllocationsByBudgetId(budget.getId());
        List<CommercialLedgerEntry> ledgerEntries = budget == null
            ? List.of()
            : commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        List<Task> packageTasks = collaborationService
            .listTasks(event.getOrganizationId(), event.getId(), "COORDINATION")
            .stream()
            .filter(item -> PACKAGE_TASK.equals(item.getContextType()))
            .toList();
        List<PackageDependency> dependencies = plan == null
            ? List.of()
            : commercialPort.findDependenciesByPlanId(plan.getId());
        List<ServiceDependency> serviceDependencies = plan == null
            ? List.of()
            : commercialPort.findServiceDependenciesByPlanId(plan.getId());
        List<PackageView> packages = plan == null
            ? List.of()
            : commercialPort.findPackagesByPlanId(plan.getId()).stream()
                .map(item -> packageView(item, packageTasks, dependencies, ledgerEntries))
                .toList();
        CommercialPositionCalculator.CommercialPosition position = budget == null
            ? null
            : positionCalculator.calculate(
                budget,
                allocations,
                ledgerEntries,
                packages.stream().flatMap(item -> item.serviceEngagements().stream()).toList()
            );
        return new Workspace(
            event.getId(),
            event.getSlug(),
            event.getStartDate(),
            guardrail,
            plan,
            budget,
            position,
            ledgerEntries,
            packages,
            dependencies,
            serviceDependencies
        );
    }

    /** Loads every record that belongs to one package workspace. */
    private PackageView packageView(
        DeliveryPackage deliveryPackage,
        List<Task> packageTasks,
        List<PackageDependency> dependencies,
        List<CommercialLedgerEntry> ledgerEntries
    ) {
        boolean archived = deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED;
        List<Task> tasks = packageTasks.stream()
            .filter(item -> deliveryPackage.getId().equals(item.getParentContextId()))
            .toList();
        if (archived) {
            tasks = List.of();
        }
        List<ServiceEngagement> engagements =
            archived ? List.of() : commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId());
        List<PackageAllocation> packageAllocations = archived
            ? List.of()
            : commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId());
        List<PackageDeliverable> deliverables =
            archived ? List.of() : commercialPort.findDeliverablesByPackageId(deliveryPackage.getId());
        List<PackageDecision> decisions =
            archived ? List.of() : commercialPort.findDecisionsByPackageId(deliveryPackage.getId());
        List<PackageDependency> relatedDependencies = archived
            ? List.of()
            : dependencies.stream()
                .filter(item -> deliveryPackage.getId().equals(item.getPredecessorPackageId())
                    || deliveryPackage.getId().equals(item.getSuccessorPackageId()))
                .toList();
        boolean deletable = deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.DRAFT
            && tasks.isEmpty()
            && !commercialPort.hasPackageHistory(deliveryPackage.getId());
        return new PackageView(
            deliveryPackage,
            archived ? List.of() : commercialPort.findActivePackageTeam(deliveryPackage.getId()),
            packageAllocations,
            engagements,
            deliverables,
            tasks,
            decisions,
            relatedDependencies,
            positionCalculator.calculatePackage(
                deliveryPackage.getId(),
                packageAllocations,
                ledgerEntries,
                engagements
            ),
            deletable,
            readyToAccept(
                deliveryPackage, engagements, deliverables, decisions, relatedDependencies)
        );
    }

    /**
     * Derived signal for the guided package-acceptance action: true when the
     * package is in the delivery span and every provider engagement and every
     * deliverable is done, so a human can accept the accountable outcome. The
     * package is never auto-accepted — this only tells the workspace to offer it.
     */
    private boolean readyToAccept(
        DeliveryPackage deliveryPackage,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<PackageDecision> decisions,
        List<PackageDependency> dependencies
    ) {
        boolean inDeliverySpan = deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.ACTIVE
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.DELIVERED;
        boolean engagementsDone = engagements.stream()
            .allMatch(item -> item.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
                || item.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED);
        boolean deliverablesDone = !deliverables.isEmpty() && deliverables.stream()
            .allMatch(item -> item.getStatus() == PackageDeliverableStatus.ACCEPTED
                || item.getStatus() == PackageDeliverableStatus.WAIVED);
        boolean decisionsDone = decisions.stream()
            .noneMatch(item -> item.getStatus() == PackageDecisionStatus.OPEN);
        boolean blockersSettled = dependencies.stream()
            .noneMatch(item -> item.isBlocking()
                && item.getStatus() == PackageDependencyStatus.ACTIVE);
        return inDeliverySpan
            && engagementsDone
            && deliverablesDone
            && decisionsDone
            && blockersSettled;
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Read model for one package and its operational children. */
    public record PackageView(
        DeliveryPackage deliveryPackage,
        List<PackageTeamMember> packageTeam,
        List<PackageAllocation> allocations,
        List<ServiceEngagement> serviceEngagements,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<PackageDecision> decisions,
        List<PackageDependency> dependencies,
        CommercialPositionCalculator.PackageCommercialPosition commercialPosition,
        boolean deletable,
        boolean readyToAccept
    ) {}

    /** Read model for the complete event-level Coordination commercial workspace. */
    public record Workspace(
        UUID eventId,
        String eventSlug,
        LocalDate eventStartDate,
        CommercialGuardrail guardrail,
        CoordinationPlan coordinationPlan,
        CommercialBudget commercialBudget,
        CommercialPositionCalculator.CommercialPosition commercialPosition,
        List<CommercialLedgerEntry> ledgerEntries,
        List<PackageView> packages,
        List<PackageDependency> dependencies,
        List<ServiceDependency> serviceDependencies
    ) {
        /** Backward-compatible fixture constructor for package-only callers. */
        public Workspace(
            UUID eventId,
            String eventSlug,
            LocalDate eventStartDate,
            CommercialGuardrail guardrail,
            CoordinationPlan coordinationPlan,
            CommercialBudget commercialBudget,
            CommercialPositionCalculator.CommercialPosition commercialPosition,
            List<CommercialLedgerEntry> ledgerEntries,
            List<PackageView> packages,
            List<PackageDependency> dependencies
        ) {
            this(eventId, eventSlug, eventStartDate, guardrail, coordinationPlan,
                commercialBudget, commercialPosition, ledgerEntries, packages,
                dependencies, List.of());
        }

        /** Compatibility constructor for legacy readiness fixtures. */
        public Workspace(
            UUID eventId,
            String eventSlug,
            LocalDate eventStartDate,
            CommercialGuardrail guardrail,
            CoordinationPlan coordinationPlan,
            CommercialBudget commercialBudget,
            List<?> ignoredLegacyPosition,
            List<PackageView> packages,
            List<PackageDependency> dependencies
        ) {
            this(eventId, eventSlug, eventStartDate, guardrail, coordinationPlan,
                commercialBudget, null, List.of(), packages, dependencies, List.of());
        }
    }
}
