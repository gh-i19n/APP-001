package org.i19n.eventorch.modules.event.planning.application.review;

import org.i19n.eventorch.modules.event.planning.application.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class BigIdeaReviewServiceTest {

    @Mock
    private BigIdeaReviewTokenRepository tokenRepository;
    @Mock
    private BigIdeaGenerationService bigIdeaGenerationService;
    @Mock
    private BigIdeaExportService bigIdeaExportService;
    @Mock
    private BigIdeaReviewEmailService emailService;
    @Mock
    private CorporateEventPlanRepository planRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private EventClientContactRepository clientContactRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ExternalPortalAccessService externalPortalAccessService;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @Mock
    private EventCollaborationService collaborationService;

    private BigIdeaReviewService newService() {
        return new BigIdeaReviewService(
            tokenRepository,
            bigIdeaGenerationService,
            bigIdeaExportService,
            emailService,
            planRepository,
            eventRepository,
            clientContactRepository,
            userRepository,
            externalPortalAccessService,
            eventPublisher,
            collaborationService
        );
    }

    @Test
    void submitDecisionNotifiesLeadPlannerOnChangesRequested() {
        BigIdeaReviewService service = newService();
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID tokenId = UUID.randomUUID();
        UUID leadPlannerId = UUID.randomUUID();

        BigIdeaReviewToken reviewToken = new BigIdeaReviewToken();
        reviewToken.setId(tokenId);
        reviewToken.setPlanId(planId);
        reviewToken.setToken("tok-123");
        reviewToken.setReviewType("BIG_IDEA");
        reviewToken.setStatus("PENDING");
        reviewToken.setExpiresAt(Instant.now().plusSeconds(3600));

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);

        Event event = new Event();
        event.setId(eventId);
        event.setLeadPlannerId(leadPlannerId);

        when(tokenRepository.findByToken("tok-123")).thenReturn(Optional.of(reviewToken));
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

        service.submitDecision("tok-123", "CHANGES_REQUESTED", "Needs a bolder theme");

        verify(collaborationService).notifyUser(
            eq(event),
            eq(leadPlannerId),
            isNull(),
            eq("BIG_IDEA_REVIEWED"),
            eq("Changes requested on Big Idea"),
            eq("Needs a bolder theme"),
            eq("BIG_IDEA_REVIEW"),
            eq(tokenId)
        );
    }

    @Test
    void reviewDataRendersTheFrozenBigIdeaInsteadOfTheLiveDraft() throws Exception {
        BigIdeaReviewService service = newService();
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        BigIdeaReviewToken token = reviewToken(planId, "tok-frozen");
        token.setSnapshotJson(JsonMapper.builder().build()
            .writeValueAsString(bigIdea("Frozen theme")));
        CorporateEventPlan plan = plan(planId, eventId);

        when(tokenRepository.findByToken("tok-frozen")).thenReturn(Optional.of(token));
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(namedEvent(eventId)));
        BigIdeaReviewService.ReviewData data = service.getReviewData("tok-frozen");

        assertThat(data.bigIdea().theme()).isEqualTo("Frozen theme");
    }

    @Test
    void aDecisionIsRejectedWhenTheBigIdeaChangedAfterTheReviewWasSent() throws Exception {
        BigIdeaReviewService service = newService();
        UUID planId = UUID.randomUUID();
        BigIdeaReviewToken token = reviewToken(planId, "tok-stale");
        token.setSnapshotJson(JsonMapper.builder().build()
            .writeValueAsString(bigIdea("Frozen theme")));
        when(tokenRepository.findByToken("tok-stale")).thenReturn(Optional.of(token));
        when(bigIdeaGenerationService.getBigIdea(planId)).thenReturn(bigIdea("Changed live theme"));

        assertThatThrownBy(() -> service.submitDecision("tok-stale", "APPROVED", null))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("changed after this review was sent");
    }

    @Test
    void aDecisionIsAcceptedWhenOnlyTheWorkflowStatusChangedAfterSend() throws Exception {
        BigIdeaReviewService service = newService();
        UUID planId = UUID.randomUUID();
        BigIdeaReviewToken token = reviewToken(planId, "tok-under-review");
        token.setSnapshotJson(JsonMapper.builder().build()
            .writeValueAsString(bigIdea("GENERATED", "Frozen theme")));
        when(tokenRepository.findByToken("tok-under-review")).thenReturn(Optional.of(token));
        when(bigIdeaGenerationService.getBigIdea(planId))
            .thenReturn(bigIdea("UNDER_REVIEW", "Frozen theme"));
        when(planRepository.findById(planId)).thenReturn(Optional.empty());
        when(tokenRepository.findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
            planId, token.getBatchId(), "BIG_IDEA"))
            .thenReturn(List.of(token));

        service.submitDecision("tok-under-review", "APPROVED", null);

        assertThat(token.getStatus()).isEqualTo("APPROVED");
    }

    private BigIdeaReviewToken reviewToken(UUID planId, String tokenValue) {
        BigIdeaReviewToken token = new BigIdeaReviewToken();
        token.setId(UUID.randomUUID());
        token.setPlanId(planId);
        token.setToken(tokenValue);
        token.setReviewType("BIG_IDEA");
        token.setStatus("PENDING");
        token.setExpiresAt(Instant.now().plusSeconds(3600));
        return token;
    }

    private CorporateEventPlan plan(UUID planId, UUID eventId) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        return plan;
    }

    private Event namedEvent(UUID eventId) {
        Event event = new Event();
        event.setId(eventId);
        event.setName("Frozen Review Summit");
        return event;
    }

    private BigIdea bigIdea(String theme) {
        return bigIdea(null, theme);
    }

    private BigIdea bigIdea(String status, String theme) {
        return new BigIdea(
            status, null, null, List.of(),
            null, null, null,
            null, null, null,
            null, null, null, null,
            theme, null, null,
            null, null, null,
            null, List.of(), null, null, null
        );
    }
}
