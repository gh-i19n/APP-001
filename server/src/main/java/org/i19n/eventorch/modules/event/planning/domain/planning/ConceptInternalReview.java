package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.ConceptReviewStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "concept_internal_reviews")
@Getter
@Setter
@NoArgsConstructor
public class ConceptInternalReview extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "requested_by", nullable = false)
    private UUID requestedBy;

    @Column(name = "reviewer_id", nullable = false)
    private UUID reviewerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConceptReviewStatus status = ConceptReviewStatus.PENDING;

    @Column(columnDefinition = "TEXT")
    private String comment;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "snapshot_json", columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "snapshot_hash", length = 64)
    private String snapshotHash;

    public boolean isPending() {
        return status == ConceptReviewStatus.PENDING;
    }
}
