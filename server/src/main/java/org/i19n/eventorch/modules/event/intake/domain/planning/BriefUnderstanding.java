package org.i19n.eventorch.modules.event.intake.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "brief_understandings")
@Getter
@Setter
@NoArgsConstructor
public class BriefUnderstanding extends BaseEntity {

    @Column(name = "plan_id", nullable = false, unique = true)
    private UUID planId;

    @jakarta.persistence.Version
    private long revision;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "current_document_id")
    private UUID currentDocumentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private BriefUnderstandingStatus status = BriefUnderstandingStatus.DRAFT;

    @Column(name = "draft_json", nullable = false, columnDefinition = "TEXT")
    private String draftJson;

    @Column(name = "latest_version_number", nullable = false)
    private int latestVersionNumber;

    @Column(name = "latest_confirmed_version_id")
    private UUID latestConfirmedVersionId;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "confirmed_by")
    private UUID confirmedBy;

    @Column(name = "confirmed_chapters_json", columnDefinition = "TEXT")
    private String confirmedChaptersJson;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;
}
