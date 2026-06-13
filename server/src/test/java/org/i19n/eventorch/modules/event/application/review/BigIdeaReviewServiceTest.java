package org.i19n.eventorch.modules.event.planning.application.review;

import org.i19n.eventorch.modules.event.planning.application.extraction.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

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

    @InjectMocks
    private BigIdeaReviewService reviewService;

    @Test
    void createReviewUsesSavedEventClientContacts() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID createdBy = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        Event event = event(eventId);
        EventClientContact contact = contact(
            eventId,
            "Ada Client",
            "Ada.Client@Example.com"
        );
        BigIdea bigIdea = mock(BigIdea.class);
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(eventId, organizationId))
            .thenReturn(Optional.of(event));
        when(clientContactRepository.findByEventIdOrderByCreatedAtAsc(eventId))
            .thenReturn(List.of(contact));
        when(bigIdeaGenerationService.getBigIdea(planId)).thenReturn(bigIdea);
        when(userRepository.findById(createdBy)).thenReturn(Optional.empty());

        List<BigIdeaReviewToken> tokens = reviewService.createAndSend(
            planId,
            organizationId,
            createdBy,
            List.of("  ADA.CLIENT@example.COM ")
        );

        assertThat(tokens).singleElement().satisfies(token -> {
            assertThat(token.getClientName()).isEqualTo("Ada Client");
            assertThat(token.getClientEmail()).isEqualTo("Ada.Client@Example.com");
        });
        verify(tokenRepository).saveAll(anyList());
        verify(emailService).sendReviewEmail(
            "Ada.Client@Example.com",
            "Ada Client",
            "Your event planner",
            "Test Event",
            tokens.getFirst().getToken(),
            bigIdea
        );
    }

    @Test
    void createReviewRejectsRecipientNotSavedForEvent() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        UUID createdBy = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        Event event = event(eventId);
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(eventId, organizationId))
            .thenReturn(Optional.of(event));
        when(clientContactRepository.findByEventIdOrderByCreatedAtAsc(eventId))
            .thenReturn(List.of(contact(eventId, "Ada Client", "ada@example.com")));

        assertThatThrownBy(() -> reviewService.createAndSend(
            planId,
            organizationId,
            createdBy,
            List.of("other@example.com")
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("not saved client contacts");

        verifyNoInteractions(bigIdeaGenerationService, emailService);
        verify(tokenRepository, never()).saveAll(anyList());
    }

    @Test
    void createReviewRejectsBlankRecipientSelection() {
        UUID planId = UUID.randomUUID();
        UUID eventId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        CorporateEventPlan plan = plan(planId, eventId);
        Event event = event(eventId);
        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(eventId, organizationId))
            .thenReturn(Optional.of(event));

        assertThatThrownBy(() -> reviewService.createAndSend(
            planId,
            organizationId,
            UUID.randomUUID(),
            List.of(" ")
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Select at least one client contact");

        verifyNoInteractions(clientContactRepository, bigIdeaGenerationService, emailService);
    }

    @Test
    void approvalConsumesPendingTokenAndApprovesBigIdea() {
        BigIdeaReviewToken token = pendingToken();
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));
        when(tokenRepository.findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
            token.getPlanId(), token.getBatchId(), "BIG_IDEA"))
            .thenReturn(java.util.List.of(token));

        reviewService.submitDecision("review-token", "APPROVED", null);

        assertThat(token.getStatus()).isEqualTo("APPROVED");
        assertThat(token.getReviewedAt()).isNotNull();
        verify(tokenRepository).saveAndFlush(token);
        verify(bigIdeaGenerationService).approveBigIdea(token.getPlanId());
    }

    @Test
    void approvalWaitsUntilEveryRecipientInBatchHasApproved() {
        BigIdeaReviewToken approvedToken = pendingToken();
        BigIdeaReviewToken pendingToken = pendingToken();
        pendingToken.setPlanId(approvedToken.getPlanId());
        pendingToken.setBatchId(approvedToken.getBatchId());
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(approvedToken));
        when(tokenRepository.findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
            approvedToken.getPlanId(), approvedToken.getBatchId(), "BIG_IDEA"))
            .thenReturn(java.util.List.of(approvedToken, pendingToken));

        reviewService.submitDecision("review-token", "APPROVED", null);

        assertThat(approvedToken.getStatus()).isEqualTo("APPROVED");
        assertThat(pendingToken.getStatus()).isEqualTo("PENDING");
        verify(bigIdeaGenerationService, never()).approveBigIdea(approvedToken.getPlanId());
    }

    @Test
    void changeRequestRequiresComment() {
        BigIdeaReviewToken token = pendingToken();
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));

        assertThatThrownBy(() ->
            reviewService.submitDecision("review-token", "CHANGES_REQUESTED", " ")
        )
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("comment is required");

        verify(tokenRepository, never()).saveAndFlush(token);
        verify(bigIdeaGenerationService, never()).updateStatus(token.getPlanId(), "CHANGES_REQUESTED");
    }

    @Test
    void changeRequestTrimsAndPersistsClientComment() {
        BigIdeaReviewToken token = pendingToken();
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));

        reviewService.submitDecision(
            "review-token",
            "CHANGES_REQUESTED",
            "  Align the theme with the brand voice.  "
        );

        assertThat(token.getStatus()).isEqualTo("CHANGES_REQUESTED");
        assertThat(token.getClientComment()).isEqualTo("Align the theme with the brand voice.");
        verify(bigIdeaGenerationService).updateStatus(token.getPlanId(), "CHANGES_REQUESTED");
    }

    @Test
    void expiredTokenCannotBeUsed() {
        BigIdeaReviewToken token = pendingToken();
        token.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));

        assertThatThrownBy(() ->
            reviewService.submitDecision("review-token", "APPROVED", null)
        )
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("expired");

        verify(tokenRepository, never()).saveAndFlush(token);
        verify(bigIdeaGenerationService, never()).approveBigIdea(token.getPlanId());
    }

    @Test
    void reviewTokenCanExportDocx() {
        BigIdeaReviewToken token = pendingToken();
        byte[] content = {1, 2, 3};
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));
        when(bigIdeaExportService.export(token.getPlanId(), "docx")).thenReturn(content);
        when(bigIdeaExportService.getFilename(token.getPlanId(), "docx"))
            .thenReturn("big-idea-blueprint-event.docx");

        BigIdeaReviewService.ReviewExport export =
            reviewService.exportReview("review-token", "docx");

        assertThat(export.content()).isEqualTo(content);
        assertThat(export.filename()).isEqualTo("big-idea-blueprint-event.docx");
        assertThat(export.contentType())
            .isEqualTo("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    @Test
    void expiredReviewTokenCannotExport() {
        BigIdeaReviewToken token = pendingToken();
        token.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> reviewService.exportReview("review-token", "pdf"))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("expired");

        verifyNoInteractions(bigIdeaExportService);
    }

    private BigIdeaReviewToken pendingToken() {
        BigIdeaReviewToken token = new BigIdeaReviewToken();
        token.setPlanId(UUID.randomUUID());
        token.setBatchId(UUID.randomUUID());
        token.setToken("review-token");
        token.setExpiresAt(Instant.now().plus(1, ChronoUnit.DAYS));
        return token;
    }

    private CorporateEventPlan plan(UUID planId, UUID eventId) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);
        plan.setEventName("Test Event");
        return plan;
    }

    private Event event(UUID eventId) {
        Event event = new Event();
        event.setId(eventId);
        event.setName("Test Event");
        return event;
    }

    private EventClientContact contact(UUID eventId, String name, String email) {
        EventClientContact contact = new EventClientContact();
        contact.setEventId(eventId);
        contact.setName(name);
        contact.setEmail(email);
        contact.setRole("Budget approver");
        return contact;
    }
}
