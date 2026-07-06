package org.i19n.eventorch.modules.providermgmt.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "provider_assignments", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class ProviderAssignment extends BaseEntity {

    @Column(name = "service_requirement_id", nullable = false)
    private UUID serviceRequirementId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "offering_id")
    private UUID offeringId;

    @Column(nullable = false, length = 30)
    private String status = "PROPOSED";

    @Column(name = "agreed_scope", columnDefinition = "TEXT")
    private String agreedScope;

    @Column(name = "agreed_cost", precision = 12, scale = 2)
    private BigDecimal agreedCost;

    @Column(name = "contract_reference", length = 255)
    private String contractReference;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "invitation_id")
    private UUID invitationId;

    @Column(name = "assigned_by", nullable = false)
    private UUID assignedBy;

    @Column(name = "assigned_at", nullable = false)
    private Instant assignedAt = Instant.now();
}
