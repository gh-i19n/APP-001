package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageAssignmentRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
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
        UUID accountableTeamMemberId
    ) {}

    /** Assigns a planning-team member to package accountability. */
    public record AssignPackage(
        @NotNull UUID teamMemberId,
        @NotNull PackageAssignmentRole role
    ) {}

    /** Advances a package's business lifecycle. */
    public record TransitionPackage(@NotNull DeliveryPackageStatus status) {}

    /** Changes risk/blocked health independently from lifecycle. */
    public record SetPackageHealth(@NotNull PackageHealth health) {}

    /** Reserves one funding source against a package. */
    public record CreateAllocation(
        @NotBlank String label,
        @NotNull PackageBudgetTreatment fundingTreatment,
        @NotNull @DecimalMin(value = "0.0", inclusive = true) BigDecimal amount,
        String notes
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
        ServiceEngagementStatus status,
        UUID providerId,
        LocalDate targetDeliveryDate
    ) {}

    /** Advances the external provider relationship through its own lifecycle. */
    public record TransitionEngagement(@NotNull ServiceEngagementStatus status) {}

    /** Defines an inspectable package output. */
    public record CreateDeliverable(
        UUID serviceEngagementId,
        @NotBlank String name,
        String description,
        @NotBlank String acceptanceCriteria,
        UUID ownerTeamMemberId,
        LocalDate dueDate
    ) {}

    /** Creates a person-level action inside a package. */
    public record CreateTask(
        @NotBlank String title,
        String description,
        String priority,
        UUID assignedTo,
        LocalDate dueDate
    ) {}
}
