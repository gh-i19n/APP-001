package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProposalStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "proposals")
@Getter
@Setter
@NoArgsConstructor
public class Proposal extends BaseEntity {

    @Column(name = "service_requirement_id", nullable = false)
    private UUID serviceRequirementId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    /** Optional — links to a specific ProviderOffering from the provider catalog. */
    @Column(name = "offering_id")
    private UUID offeringId;

    /** Optional — the ProviderInvitation that initiated this sourcing round. */
    @Column(name = "invitation_id")
    private UUID invitationId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "proposed_scope", columnDefinition = "TEXT")
    private String proposedScope;

    @Column(name = "proposed_amount", precision = 20, scale = 2)
    private BigDecimal proposedAmount;

    @Column(nullable = false, length = 10)
    private String currency = "GBP";

    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ProposalStatus status = ProposalStatus.DRAFT;

    @Column(columnDefinition = "TEXT")
    private String terms;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "review_notes", columnDefinition = "TEXT")
    private String reviewNotes;

    /** Incremented on each provider re-submission. */
    @Column(nullable = false)
    private int version = 1;
}
