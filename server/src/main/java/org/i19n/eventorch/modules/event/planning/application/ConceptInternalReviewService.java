package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.ConceptReviewStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ConceptInternalReviewRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Gates a concept's client-facing send on a second team member's review —
 * closes the "no internal reviewer" gap against standard planning practice.
 * A review is requested, decided (approved / changes requested) by the named
 * reviewer, and superseded whenever the concept is reopened for amendment so
 * a fresh review is required before the amended concept can be re-sent.
 */
@Service
@RequiredArgsConstructor
public class ConceptInternalReviewService {

    private final ApplicationTime applicationTime;

    private final ConceptInternalReviewRepository reviewRepository;
    private final EventTeamMemberRepository teamMemberRepository;
    private final EventRepository eventRepository;
    private final EventCollaborationService collaborationService;
    private final ConceptApprovalSnapshotService snapshotService;
    private final ConceptBaselineService conceptBaselineService;
    private final CommercialGuardrailService commercialGuardrailService;
    private final StageReadinessService stageReadinessService;

    @Transactional
    public ConceptInternalReview request(UUID eventId, UUID requestedBy, UUID reviewerId) {
        conceptBaselineService.requireEditableEvent(eventId);
        if (!commercialGuardrailService.isConfirmed(eventId)) {
            throw new IllegalStateException("Confirm the commercial guardrail before requesting internal review.");
        }
        var blockers = stageReadinessService.conceptSubmissionBlockers(eventId);
        if (!blockers.isEmpty()) {
            throw new IllegalStateException(
                "Complete the Concept before requesting internal review: " + String.join(", ", blockers));
        }
        if (reviewerId.equals(requestedBy)) {
            throw new IllegalArgumentException("You cannot review your own concept — choose another team member.");
        }
        Event event = eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        teamMemberRepository.findByUserIdAndEventId(reviewerId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("The chosen reviewer is not a member of this event's team."));

        reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.PENDING)
            .forEach(pending -> {
                pending.setStatus(ConceptReviewStatus.WITHDRAWN);
                reviewRepository.save(pending);
            });

        ConceptInternalReview review = new ConceptInternalReview();
        review.setEventId(eventId);
        review.setRequestedBy(requestedBy);
        review.setReviewerId(reviewerId);
        String snapshotJson = snapshotService.buildSnapshotJson(eventId);
        review.setSnapshotJson(snapshotJson);
        review.setSnapshotHash(snapshotService.fingerprint(snapshotJson));
        ConceptInternalReview saved = reviewRepository.save(review);

        collaborationService.notifyUser(
            event, reviewerId, requestedBy, "CONCEPT_REVIEW_REQUESTED",
            "Concept review requested",
            "You've been asked to review \"" + event.getName() + "\" before it's sent to the client.",
            "CONCEPT_INTERNAL_REVIEW", saved.getId());
        return saved;
    }

    @Transactional
    public ConceptInternalReview decide(
        UUID eventId,
        UUID reviewId,
        UUID deciderId,
        String decision,
        String comment
    ) {
        conceptBaselineService.lockConceptEvent(eventId);
        ConceptInternalReview review = reviewRepository.findById(reviewId)
            .orElseThrow(() -> new IllegalArgumentException("Review not found: " + reviewId));
        if (!eventId.equals(review.getEventId())) {
            throw new IllegalArgumentException("Concept review does not belong to this event.");
        }
        if (!review.isPending()) {
            throw new IllegalStateException("This review has already been decided.");
        }
        if (!review.getReviewerId().equals(deciderId)) {
            throw new IllegalArgumentException("Only the assigned reviewer can decide this review.");
        }
        if (!isCurrent(review)) {
            review.setStatus(ConceptReviewStatus.SUPERSEDED);
            review.setComment("The Concept changed after this review was requested; request a fresh review.");
            review.setDecidedAt(applicationTime.now());
            return reviewRepository.save(review);
        }
        ConceptReviewStatus status = switch (decision) {
            case "APPROVED" -> ConceptReviewStatus.APPROVED;
            case "CHANGES_REQUESTED" -> ConceptReviewStatus.CHANGES_REQUESTED;
            default -> throw new IllegalArgumentException("Decision must be APPROVED or CHANGES_REQUESTED");
        };
        if (status == ConceptReviewStatus.CHANGES_REQUESTED && (comment == null || comment.isBlank())) {
            throw new IllegalArgumentException("A comment is required when requesting changes.");
        }
        review.setStatus(status);
        review.setComment(comment);
        review.setDecidedAt(applicationTime.now());
        ConceptInternalReview saved = reviewRepository.save(review);

        eventRepository.findById(review.getEventId()).ifPresent(event ->
            collaborationService.notifyUser(
                event, review.getRequestedBy(), deciderId, "CONCEPT_REVIEW_DECIDED",
                status == ConceptReviewStatus.APPROVED ? "Concept review approved" : "Concept review — changes requested",
                comment != null && !comment.isBlank() ? comment : "The internal review has been decided.",
                "CONCEPT_INTERNAL_REVIEW", saved.getId()));
        return saved;
    }

    @Transactional(readOnly = true)
    public ConceptInternalReview latestForEvent(UUID eventId) {
        return reviewRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId).orElse(null);
    }

    @Transactional(readOnly = true)
    public boolean isApproved(UUID eventId) {
        ConceptInternalReview latest = latestForEvent(eventId);
        return latest != null
            && latest.getStatus() == ConceptReviewStatus.APPROVED
            && isCurrent(latest);
    }

    @Transactional(readOnly = true)
    public boolean isCurrent(ConceptInternalReview review) {
        return review != null
            && review.getSnapshotHash() != null
            && review.getSnapshotHash().equals(snapshotService.fingerprint(review.getEventId()));
    }

    /**
     * Reopening a client-approved concept invalidates whatever review approved
     * the version that was sent — the amended concept needs its own fresh
     * review before it can be re-sent. History is preserved (SUPERSEDED, not
     * deleted).
     */
    @Transactional
    public void supersedeOnReopen(UUID eventId) {
        List<ConceptInternalReview> active = reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.APPROVED);
        active.addAll(reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.PENDING));
        active.forEach(review -> {
            review.setStatus(ConceptReviewStatus.SUPERSEDED);
            reviewRepository.save(review);
        });
    }
}
