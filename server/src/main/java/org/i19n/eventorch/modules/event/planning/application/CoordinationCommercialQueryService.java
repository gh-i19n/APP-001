package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAssignment;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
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
        CommercialPositionCalculator.CommercialPosition position = budget == null
            ? null
            : positionCalculator.calculate(budget, allocations, ledgerEntries);
        List<WorkItem> packageTasks = collaborationService
            .listWorkItems(event.getOrganizationId(), event.getId(), "COORDINATION")
            .stream()
            .filter(item -> PACKAGE_TASK.equals(item.getContextType()))
            .toList();
        List<PackageView> packages = plan == null
            ? List.of()
            : commercialPort.findPackagesByPlanId(plan.getId()).stream()
                .map(item -> packageView(item, packageTasks))
                .toList();
        List<PackageDependency> dependencies = plan == null
            ? List.of()
            : commercialPort.findDependenciesByPlanId(plan.getId());
        return new Workspace(
            event.getId(),
            event.getStartDate(),
            guardrail,
            plan,
            budget,
            position,
            ledgerEntries,
            packages,
            dependencies
        );
    }

    /** Loads every record that belongs to one package workspace. */
    private PackageView packageView(
        DeliveryPackage deliveryPackage,
        List<WorkItem> packageTasks
    ) {
        List<WorkItem> tasks = packageTasks.stream()
            .filter(item -> deliveryPackage.getId().equals(item.getParentContextId()))
            .toList();
        List<ServiceEngagement> engagements =
            commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId());
        List<PackageDeliverable> deliverables =
            commercialPort.findDeliverablesByPackageId(deliveryPackage.getId());
        boolean deletable = deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.DRAFT
            && tasks.isEmpty()
            && !commercialPort.hasPackageHistory(deliveryPackage.getId());
        return new PackageView(
            deliveryPackage,
            commercialPort.findActiveAssignments(deliveryPackage.getId()),
            commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId()),
            engagements,
            deliverables,
            tasks,
            deletable,
            readyToAccept(deliveryPackage, engagements, deliverables)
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
        List<PackageDeliverable> deliverables
    ) {
        boolean inDeliverySpan = deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.ACTIVE
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.DELIVERED;
        boolean engagementsDone = engagements.stream()
            .allMatch(item -> item.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
                || item.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED);
        boolean deliverablesDone = !deliverables.isEmpty() && deliverables.stream()
            .allMatch(item -> item.getStatus() == PackageDeliverableStatus.ACCEPTED
                || item.getStatus() == PackageDeliverableStatus.WAIVED);
        return inDeliverySpan && engagementsDone && deliverablesDone;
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
        List<PackageAssignment> assignments,
        List<PackageAllocation> allocations,
        List<ServiceEngagement> serviceEngagements,
        List<PackageDeliverable> deliverables,
        List<WorkItem> tasks,
        boolean deletable,
        boolean readyToAccept
    ) {}

    /** Read model for the complete event-level Coordination commercial workspace. */
    public record Workspace(
        UUID eventId,
        LocalDate eventStartDate,
        CommercialGuardrail guardrail,
        CoordinationPlan coordinationPlan,
        CommercialBudget commercialBudget,
        CommercialPositionCalculator.CommercialPosition commercialPosition,
        List<CommercialLedgerEntry> ledgerEntries,
        List<PackageView> packages,
        List<PackageDependency> dependencies
    ) {}
}
