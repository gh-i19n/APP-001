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
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpCandidateStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/** Records a vendor considered for one RFP while preserving the invitation snapshot. */
@Entity
@Table(name = "rfp_candidates")
@Getter
@Setter
@NoArgsConstructor
public class RfpCandidate extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "rfp_id", nullable = false)
    private UUID rfpId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(name = "supplier_organization_id")
    private UUID supplierOrganizationId;

    @Column(name = "provider_name", nullable = false, length = 255)
    private String providerName;

    @Column(name = "contact_email", length = 320)
    private String contactEmail;

    @Column(name = "contact_phone", length = 30)
    private String contactPhone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private RfpCandidateStatus status = RfpCandidateStatus.SHORTLISTED;

    @Column(name = "invited_at")
    private Instant invitedAt;

    @Column(name = "responded_at")
    private Instant respondedAt;

    @Column(name = "invitation_token_hash", length = 64)
    private String invitationTokenHash;

    @Column(name = "invitation_expires_at")
    private Instant invitationExpiresAt;

    @Column(name = "invitation_opened_at")
    private Instant invitationOpenedAt;

    @Column(name = "response_note", columnDefinition = "TEXT")
    private String responseNote;
}
