package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Groups the small HTTP command DTOs for the replacement Coordination
 * workflow while keeping them out of controllers and domain packages.
 */
public final class CoordinationCommercialRequests {

    /** Prevents construction of this DTO namespace. */
    private CoordinationCommercialRequests() {}

    /** Defines the client-approved commercial boundary in Concept. */
    public record SaveGuardrail(
        @NotBlank String currency,
        @DecimalMin(value = "0.0", inclusive = true) BigDecimal targetAmount,
        @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal ceilingAmount,
        String assumptions
    ) {}

    /** Creates an accountable outcome package from approved scope. */
    public record CreatePackage(
        @NotBlank String name,
        @NotBlank String outcome,
        @NotBlank String scope,
        DeliveryStrategy deliveryStrategy,
        PackageBudgetTreatment budgetTreatment,
        String reportingCategory,
        String sourceType,
        String sourceReference,
        LocalDate targetStartDate,
        LocalDate targetEndDate,
        /** Deprecated compatibility input; package coverage is derived from its services. */
        PackageScheduleWindow scheduleWindow,
        UUID accountableTeamMemberId,
        List<InitialBudgetPurpose> budgetPurposes,
        List<@Valid InitialProviderService> providerServices,
        List<@Valid InitialDeliverable> deliverables,
        List<InitialTask> tasks
    ) {}

    /** Prefills one package-scoped budget purpose from a reviewed template. */
    public record InitialBudgetPurpose(
        @NotBlank String label,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal amount
    ) {}

    /** Prefills one provider need without selecting or contacting a vendor. */
    public record InitialProviderService(
        @NotBlank String name,
        @NotBlank String brief,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal estimatedAmount,
        String completionCheck,
        LocalDate targetDeliveryDate,
        PackageScheduleWindow scheduleWindow,
        List<@Valid InitialDeliverable> deliverables
    ) {}

    /** Prefills either a service-linked or package-level output. */
    public record InitialDeliverable(
        @NotBlank String name,
        String description,
        @NotBlank String acceptanceCriteria
    ) {}

    /** Prefills one package task that the planner can assign and schedule. */
    public record InitialTask(@NotBlank String title) {}

    /** Supplies missing practical records to a package created by an older template. */
    public record ApplyTemplateContents(
        List<InitialBudgetPurpose> budgetPurposes,
        List<@Valid InitialProviderService> providerServices,
        List<@Valid InitialDeliverable> deliverables,
        List<InitialTask> tasks
    ) {}

    /** Adds an event-team member to a defined package responsibility. */
    public record AddPackageTeamMember(
        @NotNull UUID teamMemberId,
        @NotNull PackageTeamRole role,
        @NotBlank String responsibility
    ) {}

    /** Advances a package's business lifecycle. */
    public record TransitionPackage(
        @NotNull DeliveryPackageStatus status,
        String note
    ) {}

    /** Changes risk/blocked health independently from lifecycle. */
    public record SetPackageHealth(
        @NotNull PackageHealth health,
        @Size(max = 1000) String reason
    ) {}

    /** Updates the package's delivery and funding setup decisions. */
    public record UpdatePackageSetup(
        @NotNull DeliveryStrategy deliveryStrategy,
        @NotNull PackageBudgetTreatment budgetTreatment
    ) {}

    /** Updates package readiness dates. Coverage is derived from its services. */
    public record SchedulePackage(
        LocalDate targetStartDate,
        LocalDate targetEndDate,
        PackageScheduleWindow scheduleWindow
    ) {}

    /** Creates a planned ordering dependency between two accountable packages. */
    public record CreatePackageDependency(
        @NotNull UUID predecessorPackageId,
        @NotNull UUID successorPackageId,
        DependencyType dependencyType,
        Integer lagDays,
        Boolean blocking,
        Priority criticality,
        @NotBlank String reason,
        UUID ownerPackageMemberId,
        @Valid HandoffInput handoff
    ) {}

    /** Connects one service handoff to another service in the same plan. */
    public record CreateServiceDependency(
        @NotNull UUID predecessorServiceId,
        @NotNull UUID successorServiceId,
        Boolean blocking,
        @NotBlank String reason,
        @Valid HandoffInput handoff
    ) {}

    public record HandoffInput(
        @NotBlank @jakarta.validation.constraints.Pattern(regexp = "HANDOFF|PACKAGE_SEQUENCE") String scope,
        @NotBlank @Size(max = 1000) String prerequisite,
        @NotBlank @Size(max = 1000) String waitingWork
    ) {
        public org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService.HandoffInput toCommand() {
            return new org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService.HandoffInput(scope, prerequisite, waitingWork);
        }
    }

    public record ReviewDependency(
        @NotNull @jakarta.validation.constraints.Min(0) Long version,
        boolean blocking,
        @NotBlank @Size(max = 1000) String reason,
        @NotNull @Valid HandoffInput handoff
    ) {}

    /** Sets whether event dependency planning is deferred, underway, or complete. */
    public record SetDependencySetupStatus(
        @NotNull org.i19n.eventorch.modules.event.planning.domain.enums.DependencySetupStatus status
    ) {}

    /** Applies the planner-selected links from a saved AI suggestion draft. */
    public record ApplyDependencySuggestions(
        List<@NotNull @Valid ApplyDependencySuggestion> suggestions
    ) {
        /** Converts validated transport selections to application commands. */
        public List<org.i19n.eventorch.modules.event.planning.application.CoordinationDependencyWorkflowService.ApplySuggestion> toCommands() {
            return suggestions == null ? List.of() : suggestions.stream().map(item ->
                new org.i19n.eventorch.modules.event.planning.application.CoordinationDependencyWorkflowService.ApplySuggestion(
                    item.kind(), item.predecessorId().toString(), item.successorId().toString(),
                    item.blocking(), item.reason())).toList();
        }
    }

    public record ApplyDependencySuggestion(
        @NotBlank String kind,
        @NotNull UUID predecessorId,
        @NotNull UUID successorId,
        boolean blocking,
        @NotBlank @Size(max = 1000) String reason
    ) {}

    /** Reassigns follow-through for an active dependency. */
    public record AssignPackageDependencyOwner(@NotNull UUID ownerPackageMemberId) {}

    /** Opens one operational decision inside a package. */
    public record CreatePackageDecision(
        @NotBlank String title,
        String context,
        @NotNull UUID ownerPackageMemberId,
        @NotNull LocalDate dueDate
    ) {}

    /** Reassigns an unresolved package decision. */
    public record AssignPackageDecisionOwner(@NotNull UUID ownerPackageMemberId) {}

    /** Records either the decision outcome or why the decision was waived. */
    public record ResolvePackageDecision(@NotBlank String resolution) {}

    /** Changes whether a dependency is still active in the package graph. */
    public record SetPackageDependencyStatus(
        @NotNull PackageDependencyStatus status,
        @Size(max = 1000) String fulfillmentNote
    ) {}

    /** Reserves one funding source against a package. */
    public record CreateAllocation(
        @NotBlank String label,
        @NotNull PackageBudgetTreatment fundingTreatment,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal amount,
        String notes
    ) {}

    /** Revises an existing package budget purpose without changing ledger facts. */
    public record UpdateAllocation(
        @NotBlank String label,
        @NotNull PackageBudgetTreatment fundingTreatment,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal amount,
        String notes,
        @NotBlank String reason
    ) {}

    /** Appends an immutable commercial estimate, quote, commitment, or actual. */
    public record AppendLedgerEntry(
        UUID packageAllocationId,
        UUID serviceEngagementId,
        UUID parentEntryId,
        UUID supersedesEntryId,
        @NotNull CommercialLedgerEntryType entryType,
        CommercialLedgerStatus status,
        @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal amount,
        String currency,
        String reference,
        String description,
        LocalDate effectiveDate
    ) {}

    /** Opens a provider relationship beneath an external-capable package. */
    public record CreateEngagement(
        @NotBlank String name,
        @NotBlank String brief,
        String completionCheck,
        org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute sourcingRoute,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal estimatedAmount,
        @NotNull UUID coordinatorPackageMemberId,
        LocalDate targetDeliveryDate,
        // Event coverage is independent of this service's readiness date.
        PackageScheduleWindow scheduleWindow,
        List<@Valid ServiceDeliverable> deliverables
    ) {}

    /** Corrects the descriptive detail of a provider service already on a package. */
    public record UpdateEngagement(
        @NotBlank String name,
        @NotBlank String brief,
        String completionCheck,
        org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute sourcingRoute,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal estimatedAmount,
        @NotNull UUID coordinatorPackageMemberId,
        LocalDate targetDeliveryDate,
        // Event coverage is independent of this service's readiness date.
        PackageScheduleWindow scheduleWindow,
        List<@Valid ServiceDeliverable> deliverables
    ) {}

    /** Defines a deliverable within the provider-service form. Id is set only when editing. */
    public record ServiceDeliverable(
        UUID id,
        @NotBlank String name,
        String description,
        @NotBlank String acceptanceCriteria,
        @NotNull UUID ownerPackageMemberId,
        LocalDate dueDate,
        @NotNull PackageScheduleWindow timingProfile,
        @NotNull Boolean deemedAcceptanceEnabled,
        @NotNull @Min(1) Integer deemedAcceptanceDays
    ) {}

    /** Assigns the internal package member responsible for one provider service. */
    public record AssignEngagementCoordinator(@NotNull UUID coordinatorPackageMemberId) {}

    /** Advances the external provider relationship through its own lifecycle. */
    public record TransitionEngagement(@NotNull ServiceEngagementStatus status) {}

    /** Chooses the sourcing path before work starts. */
    public record ChooseSourcingRoute(
        @NotNull org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute route
    ) {}

    /** Links the actual booking or signed agreement to delivery. */
    public record ConfirmArrangement(@NotBlank String reference) {}

    public record DirectBookingDecision(boolean approved, String reason) {}

    /** Records how a service-level completion check was met. */
    public record AcceptServiceCompletion(@NotBlank String completionNote) {}

    /** Cancels a provider need while preserving why the planner changed course. */
    public record CancelEngagement(@NotBlank String reason) {}

    /** Requires an auditable explanation before package work is cancelled. */
    public record CancelPackage(@NotBlank String reason) {}

    /** Defines an inspectable package output. */
    public record CreateDeliverable(
        UUID serviceEngagementId,
        @NotBlank String name,
        String description,
        @NotBlank String acceptanceCriteria,
        @NotNull UUID ownerPackageMemberId,
        LocalDate dueDate,
        PackageScheduleWindow timingProfile,
        Boolean deemedAcceptanceEnabled,
        Integer deemedAcceptanceDays
    ) {}

    /** Corrects an unfinished package output without changing its lifecycle. */
    public record UpdateDeliverable(
        UUID serviceEngagementId,
        @NotBlank String name,
        String description,
        @NotBlank String acceptanceCriteria,
        @NotNull UUID ownerPackageMemberId,
        LocalDate dueDate,
        @NotNull PackageScheduleWindow timingProfile,
        @NotNull Boolean deemedAcceptanceEnabled,
        @NotNull Integer deemedAcceptanceDays
    ) {}

    /** Moves an unfinished output to another executing package member. */
    public record AssignDeliverableOwner(@NotNull UUID ownerPackageMemberId) {}

    /** Sends a submitted deliverable back for rework with a reason. */
    public record RequestDeliverableChanges(@NotBlank String reason) {}

    /** Waives a deliverable that is no longer required, with a reason. */
    public record WaiveDeliverable(@NotBlank String reason) {}

    /** Creates a person-level action inside a package. */
    public record CreateTask(
        @NotBlank String title,
        String description,
        String priority,
        UUID assignedPackageMemberId,
        LocalDate dueDate
    ) {}
}
