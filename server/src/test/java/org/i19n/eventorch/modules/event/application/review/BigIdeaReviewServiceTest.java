package org.i19n.eventorch.modules.event.application.review;

import org.i19n.eventorch.modules.event.application.extraction.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.infrastructure.repository.BigIdeaReviewTokenRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
    private UserRepository userRepository;

    @InjectMocks
    private BigIdeaReviewService reviewService;

    @Test
    void approvalConsumesPendingTokenAndApprovesBigIdea() {
        BigIdeaReviewToken token = pendingToken();
        when(tokenRepository.findByToken("review-token")).thenReturn(Optional.of(token));
        when(tokenRepository.findByPlanIdAndBatchIdOrderByCreatedAtAsc(
            token.getPlanId(), token.getBatchId())).thenReturn(java.util.List.of(token));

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
        when(tokenRepository.findByPlanIdAndBatchIdOrderByCreatedAtAsc(
            approvedToken.getPlanId(), approvedToken.getBatchId()))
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
}
