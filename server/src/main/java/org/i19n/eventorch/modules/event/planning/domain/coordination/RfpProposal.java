package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpProposalStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Stores a vendor's commercial and delivery response to one RFP. */
@Entity
@Table(name = "rfp_proposals")
@Getter
@Setter
@NoArgsConstructor
public class RfpProposal extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "rfp_id", nullable = false)
    private UUID rfpId;

    @Column(name = "candidate_id", nullable = false)
    private UUID candidateId;

    @Column(name = "proposed_amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal proposedAmount;

    @Column(nullable = false, length = 10)
    private String currency;

    @Column(name = "delivery_summary", nullable = false, columnDefinition = "TEXT")
    private String deliverySummary;

    @Column(columnDefinition = "TEXT")
    private String terms;

    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private RfpProposalStatus status = RfpProposalStatus.RECEIVED;
}
