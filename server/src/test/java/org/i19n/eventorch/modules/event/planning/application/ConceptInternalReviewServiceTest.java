package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.ConceptReviewStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ConceptInternalReviewRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConceptInternalReviewServiceTest {

    @Mock
    private ConceptInternalReviewRepository reviewRepository;
    @Mock
    private EventTeamMemberRepository teamMemberRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private EventCollaborationService collaborationService;
    @Mock
    private ConceptApprovalSnapshotService snapshotService;
    @Mock
    private ConceptBaselineService conceptBaselineService;
    @Mock
    private CommercialGuardrailService commercialGuardrailService;
    @Mock
    private StageReadinessService stageReadinessService;
    // A real ApplicationTime on a fixed clock: @InjectMocks passes spies to the
    // constructor too, so decision timestamps are deterministic.
    @Spy
    private ApplicationTime applicationTime =
        new ApplicationTime(Clock.fixed(Instant.parse("2027-01-01T00:00:00Z"), ZoneOffset.UTC));

    @InjectMocks
    private ConceptInternalReviewService service;

    private final UUID eventId = UUID.randomUUID();
    private final UUID requestedBy = UUID.randomUUID();
    private final UUID reviewerId = UUID.randomUUID();
    private Event event;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(eventId);
        event.setName("Q3 Partner Summit");
        lenient().when(reviewRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        lenient().when(snapshotService.buildSnapshotJson(eventId)).thenReturn("{\"version\":1}");
        lenient().when(snapshotService.fingerprint("{\"version\":1}")).thenReturn("current-hash");
        lenient().when(snapshotService.fingerprint(eventId)).thenReturn("current-hash");
        // Requesting a review is gated on a confirmed commercial guardrail and a
        // Concept with no readiness blockers (the mock's default empty list), so
        // the request tests below reach the reviewer rules they exercise.
        lenient().when(commercialGuardrailService.isConfirmed(eventId)).thenReturn(true);
    }

    @Test
    void requestingReviewFromYourselfIsRejected() {
        assertThatThrownBy(() -> service.request(eventId, requestedBy, requestedBy))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("cannot review your own concept");
    }

    @Test
    void requestingReviewFromSomeoneOffTheEventTeamIsRejected() {
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(teamMemberRepository.findByUserIdAndEventId(reviewerId, eventId)).thenReturn(Optional.empty());
        lenient().when(reviewRepository.findByEventIdAndStatus(any(), any())).thenReturn(List.of());

        assertThatThrownBy(() -> service.request(eventId, requestedBy, reviewerId))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("not a member of this event's team");
    }

    @Test
    void requestingAReviewWithdrawsAnyPriorPendingRequestAndNotifiesTheReviewer() {
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(teamMemberRepository.findByUserIdAndEventId(reviewerId, eventId))
            .thenReturn(Optional.of(new EventTeamMember()));
        ConceptInternalReview priorPending = new ConceptInternalReview();
        priorPending.setId(UUID.randomUUID());
        priorPending.setStatus(ConceptReviewStatus.PENDING);
        when(reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.PENDING))
            .thenReturn(List.of(priorPending));

        ConceptInternalReview created = service.request(eventId, requestedBy, reviewerId);

        assertThat(priorPending.getStatus()).isEqualTo(ConceptReviewStatus.WITHDRAWN);
        assertThat(created.getStatus()).isEqualTo(ConceptReviewStatus.PENDING);
        assertThat(created.getReviewerId()).isEqualTo(reviewerId);
        assertThat(created.getSnapshotJson()).isEqualTo("{\"version\":1}");
        assertThat(created.getSnapshotHash()).isEqualTo("current-hash");
        verify(collaborationService).notifyUser(
            eq(event), eq(reviewerId), eq(requestedBy), eq("CONCEPT_REVIEW_REQUESTED"),
            any(), any(), any(), any());
    }

    @Test
    void decidingAsSomeoneOtherThanTheAssignedReviewerIsRejected() {
        ConceptInternalReview review = pendingReview();
        when(reviewRepository.findById(review.getId())).thenReturn(Optional.of(review));

        assertThatThrownBy(() -> service.decide(
            eventId, review.getId(), UUID.randomUUID(), "APPROVED", null))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Only the assigned reviewer");
    }

    @Test
    void requestingChangesWithoutACommentIsRejected() {
        ConceptInternalReview review = pendingReview();
        when(reviewRepository.findById(review.getId())).thenReturn(Optional.of(review));

        assertThatThrownBy(() -> service.decide(
            eventId, review.getId(), reviewerId, "CHANGES_REQUESTED", " "))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("comment is required");
    }

    @Test
    void approvingNotifiesTheRequester() {
        ConceptInternalReview review = pendingReview();
        when(reviewRepository.findById(review.getId())).thenReturn(Optional.of(review));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

        ConceptInternalReview decided = service.decide(
            eventId, review.getId(), reviewerId, "APPROVED", null);

        assertThat(decided.getStatus()).isEqualTo(ConceptReviewStatus.APPROVED);
        assertThat(decided.getDecidedAt()).isNotNull();
        verify(collaborationService).notifyUser(
            eq(event), eq(requestedBy), eq(reviewerId), eq("CONCEPT_REVIEW_DECIDED"),
            any(), any(), any(), any());
    }

    @Test
    void isApprovedReflectsOnlyTheLatestReview() {
        ConceptInternalReview latest = pendingReview();
        latest.setStatus(ConceptReviewStatus.APPROVED);
        when(reviewRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.of(latest));

        assertThat(service.isApproved(eventId)).isTrue();
    }

    @Test
    void isApprovedIsFalseWhenNoReviewExists() {
        when(reviewRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.empty());

        assertThat(service.isApproved(eventId)).isFalse();
    }

    @Test
    void anApprovedReviewBecomesStaleWhenTheConceptPackageChanges() {
        ConceptInternalReview latest = pendingReview();
        latest.setStatus(ConceptReviewStatus.APPROVED);
        latest.setSnapshotHash("reviewed-hash");
        when(reviewRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId))
            .thenReturn(Optional.of(latest));
        when(snapshotService.fingerprint(eventId)).thenReturn("changed-hash");

        assertThat(service.isApproved(eventId)).isFalse();
    }

    @Test
    void decidingAReviewThroughAnotherEventsRouteIsRejected() {
        ConceptInternalReview review = pendingReview();
        when(reviewRepository.findById(review.getId())).thenReturn(Optional.of(review));

        assertThatThrownBy(() -> service.decide(
            UUID.randomUUID(), review.getId(), reviewerId, "APPROVED", null))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("does not belong");
    }

    @Test
    void supersedingOnReopenMarksApprovedAndPendingReviewsSuperseded() {
        ConceptInternalReview approved = pendingReview();
        approved.setStatus(ConceptReviewStatus.APPROVED);
        ConceptInternalReview pending = pendingReview();
        when(reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.APPROVED))
            .thenReturn(new java.util.ArrayList<>(List.of(approved)));
        when(reviewRepository.findByEventIdAndStatus(eventId, ConceptReviewStatus.PENDING))
            .thenReturn(new java.util.ArrayList<>(List.of(pending)));

        service.supersedeOnReopen(eventId);

        assertThat(approved.getStatus()).isEqualTo(ConceptReviewStatus.SUPERSEDED);
        assertThat(pending.getStatus()).isEqualTo(ConceptReviewStatus.SUPERSEDED);
    }

    private ConceptInternalReview pendingReview() {
        ConceptInternalReview review = new ConceptInternalReview();
        review.setId(UUID.randomUUID());
        review.setEventId(eventId);
        review.setRequestedBy(requestedBy);
        review.setReviewerId(reviewerId);
        review.setStatus(ConceptReviewStatus.PENDING);
        review.setSnapshotHash("current-hash");
        return review;
    }
}
