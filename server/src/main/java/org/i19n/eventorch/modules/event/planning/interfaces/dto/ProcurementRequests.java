package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Groups HTTP commands for the package-centred RFP workflow. */
public final class ProcurementRequests {

    /** Prevents construction of this DTO namespace. */
    private ProcurementRequests() {}

    /** Prepares an RFP without sending it to vendors. */
    public record CreateRfp(
        @NotBlank String title,
        @NotBlank String scope,
        @NotBlank String evaluationCriteria,
        LocalDate responseDeadline
    ) {}

    /** Revises the content of an RFP that has not yet been issued. */
    public record UpdateRfp(
        @NotBlank String title,
        @NotBlank String scope,
        @NotBlank String evaluationCriteria,
        LocalDate responseDeadline
    ) {}

    /** Adds a provider-directory vendor to the RFP shortlist. */
    public record ShortlistVendor(@NotNull UUID providerId) {}

    /** Selects the recipient used for one supplier's quote request. */
    public record InviteCandidate(@NotBlank @Email String recipientEmail) {}

    /** Sets a new deadline after an issued RFP has received no responses. */
    public record ExtendResponseDeadline(@NotNull LocalDate responseDeadline) {}

    /** Returns an internal recommendation without rejecting or changing supplier quotes. */
    public record ReturnRecommendation(@NotBlank @Size(max = 4000) String reason) {}

    /** Records a proposal received from an invited vendor. */
    public record RecordProposal(
        @NotNull @DecimalMin(value = "0.0", inclusive = false) BigDecimal amount,
        @NotBlank String currency,
        @NotBlank String deliverySummary,
        String terms,
        LocalDate validUntil
    ) {}
}
