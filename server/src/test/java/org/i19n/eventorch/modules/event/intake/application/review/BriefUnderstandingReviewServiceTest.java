package org.i19n.eventorch.modules.event.intake.application.review;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BriefUnderstandingReviewServiceTest {

    @Mock
    private BigIdeaReviewTokenRepository tokenRepository;
    @Mock
    private BriefUnderstandingService understandingService;
    @Mock
    private BriefUnderstandingReviewEmailService emailService;
    @Mock
    private CorporateEventPlanRepository planRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private EventClientContactRepository clientContactRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private PlanningIssueRepository issueRepository;
    @Mock
    private PlanningIssueResolutionService issueResolutionService;
    @Mock
    private ExternalPortalAccessService externalPortalAccessService;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @Mock
    private EventCollaborationService collaborationService;

    // Review tokens below expire relative to Instant.now(), so the service
    // checks expiry against the real UTC clock as well.
    private final ApplicationTime applicationTime = ApplicationTime.systemUtc();

    private BriefUnderstandingReviewService newService() {
        return new BriefUnderstandingReviewService(
            tokenRepository,
            understandingService,
            emailService,
            planRepository,
            eventRepository,
            clientContactRepository,
            userRepository,
            issueRepository,
            issueResolutionService,
            externalPortalAccessService,
            eventPublisher,
            collaborationService, applicationTime
        );
    }

    @Test
    void submitDecisionNotifiesLeadPlannerOnChangesRequested() {
        BriefUnderstandingReviewService service = newService();
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID tokenId = UUID.randomUUID();
        UUID leadPlannerId = UUID.randomUUID();

        BigIdeaReviewToken token = new BigIdeaReviewToken();
        token.setId(tokenId);
        token.setPlanId(planId);
        token.setToken("tok-456");
        token.setReviewType("BRIEF_UNDERSTANDING");
        token.setStatus("PENDING");
        token.setExpiresAt(Instant.now().plusSeconds(3600));
        token.setClientEmail("client@example.com");

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);

        Event event = new Event();
        event.setId(eventId);
        event.setLeadPlannerId(leadPlannerId);

        when(tokenRepository.findByToken("tok-456")).thenReturn(Optional.of(token));
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));

        service.submitDecision("tok-456", "CHANGES_REQUESTED", "Please clarify the audience segment", null);

        verify(collaborationService).notifyUser(
            eq(event),
            eq(leadPlannerId),
            isNull(),
            eq("BRIEF_UNDERSTANDING_REVIEWED"),
            eq("Changes requested on brief understanding"),
            eq("Please clarify the audience segment"),
            eq("BRIEF_UNDERSTANDING_REVIEW"),
            eq(tokenId)
        );
    }
}
