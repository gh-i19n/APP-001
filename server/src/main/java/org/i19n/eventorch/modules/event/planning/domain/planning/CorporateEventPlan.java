package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Stores the durable planning record for a corporate event.
 *
 * Concept fields capture the approved brief/Big Idea baseline, while
 * Coordination fields remember which locked Concept version generated the
 * workstreams and services that planners refine into the delivery plan.
 */
@Entity
@Table(name = "corporate_event_plans")
@Getter
@Setter
@NoArgsConstructor
public class CorporateEventPlan extends BaseEntity {

    @jakarta.persistence.Version
    private long revision;

    @Column(name = "event_id")
    private UUID eventId;

    @Column(name = "event_name", length = 255)
    private String eventName;

    @Column(name = "category", nullable = false, length = 30)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "primary_subtype", length = 50)
    private CorporateEventSubtype primarySubtype;

    @Column(name = "secondary_subtypes", columnDefinition = "TEXT")
    private String secondarySubtypes;

    @Column(name = "classification_confidence", precision = 5, scale = 4)
    private BigDecimal classificationConfidence;

    @Column(name = "classification_reason", columnDefinition = "TEXT")
    private String classificationReason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private EventPlanStatus status = EventPlanStatus.DRAFT;

    @Column(name = "planning_readiness_score")
    private Integer planningReadinessScore;

    @Column(name = "coordination_readiness_score")
    private Integer coordinationReadinessScore;

    @Column(name = "execution_readiness_score")
    private Integer executionReadinessScore;

    @Column(name = "analysis_id")
    private UUID analysisId;

    @Column(name = "event_summary", columnDefinition = "TEXT")
    private String eventSummary;

    @Column(name = "approved_at")
    private Instant approvedAt;

    @Column(name = "big_idea_json", columnDefinition = "TEXT")
    private String bigIdeaJson;

    @Column(name = "latest_big_idea_version_number")
    private int latestBigIdeaVersionNumber = 0;

    @Column(name = "latest_approved_big_idea_version_id")
    private UUID latestApprovedBigIdeaVersionId;

    @Column(name = "audience_profile", columnDefinition = "TEXT")
    private String audienceProfile;

    @Column(name = "audience_segments_json", columnDefinition = "TEXT")
    private String audienceSegmentsJson;

    @Column(name = "coordination_generated_from_concept_locked_at")
    private Instant coordinationGeneratedFromConceptLockedAt;

    @Column(name = "coordination_generated_at")
    private Instant coordinationGeneratedAt;

    @Column(name = "coordination_catalog_version", length = 80)
    private String coordinationCatalogVersion;

    @Column(name = "coordination_proposal_from_concept_locked_at")
    private Instant coordinationProposalFromConceptLockedAt;

    @Column(name = "coordination_proposed_at")
    private Instant coordinationProposedAt;

    @Column(name = "coordination_proposal_catalog_version", length = 80)
    private String coordinationProposalCatalogVersion;

    @Column(name = "coordination_proposal_json", columnDefinition = "TEXT")
    private String coordinationProposalJson;

    /**
     * Fingerprint of the approved budget lines the committed lanes were built
     * from.
     *
     * Generation reads the budget to decide which services exist, so the plan
     * goes out of date when the money moves — not only when the Concept is
     * re-locked. Comparing this against the current budget is what lets the
     * Master Plan admit it is stale. A whole-set fingerprint rather than a
     * timestamp because a deleted line leaves no row behind to carry one.
     *
     * Null on plans generated before this was recorded.
     */
    @Column(name = "coordination_budget_fingerprint", length = 64)
    private String coordinationBudgetFingerprint;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
