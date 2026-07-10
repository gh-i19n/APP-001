package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingAnswerMergeService;
import org.i19n.eventorch.modules.event.intake.application.BriefAnalysisService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingVersionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BriefUnderstandingAnswerMergeServiceTest {

    @Mock
    private PlanningIssueRepository issueRepository;

    private BriefUnderstandingAnswerMergeService service;
    private final tools.jackson.databind.ObjectMapper mapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        service = new BriefUnderstandingAnswerMergeService(issueRepository);
    }

    @Test
    void noResolvedIssuesReturnsOriginalNormalization() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion("audience", "What is the audience?");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of());

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).hasSize(1);
    }

    @Test
    void resolvedQuestionIsRemovedAndAnswerMerged() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion(
            "venueAndSpaces", "What venue will you use?");
        PlanningIssue resolved = resolvedIssue(
            "What venue will you use?",
            "{\"value\":\"Grand Ballroom\"}");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).isEmpty();
        assertThat(result.venueAndSpaces()).isNotNull();
        assertThat(result.venueAndSpaces().venueName()).isEqualTo("Grand Ballroom");
    }

    @Test
    void unresolvedQuestionsRemain() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestions(
            normQuestion("venueAndSpaces", "What venue?"),
            normQuestion("budget", "What is the budget?"));
        PlanningIssue resolved = resolvedIssue("What venue?", "{\"value\":\"Grand Hall\"}");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).hasSize(1);
        assertThat(result.clarificationQuestions().get(0).question())
            .isEqualTo("What is the budget?");
    }

    @Test
    void booleanFalseRemovesQuestionWhenValid() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion(
            "sustainability", "Does the event require carbon reporting?");
        PlanningIssue resolved = resolvedIssue(
            "Does the event require carbon reporting?",
            "{\"value\":false}");
        resolved.setAnswerJson("{\"value\":false}");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).isEmpty();
        assertThat(result.sustainability()).isNotNull();
        assertThat(result.sustainability().requiresCarbonReporting()).isFalse();
    }

    @Test
    void unsafeFieldPathIsRejected() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion(
            "dangerousPath", "What is the unsafe field?");
        PlanningIssue resolved = resolvedIssue(
            "What is the unsafe field?",
            "{\"value\":\"hacked\"}");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).hasSize(1);
        assertThat(result.clarificationQuestions().get(0).question())
            .isEqualTo("What is the unsafe field?");
    }

    @Test
    void nullNormalizationReturnsEmpty() {
        CorporateEventNormalization result = service.mergeResolvedAnswers(
            UUID.randomUUID(), null);
        assertThat(result).isNotNull();
        assertThat(result.clarificationQuestions()).isEmpty();
    }

    @Test
    void emptyAnswerJsonStillRemovesQuestion() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion(
            "budget", "What is the budget?");
        PlanningIssue resolved = resolvedIssue("What is the budget?", "");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).isEmpty();
    }

    @Test
    void numericAnswerIsAppliedCorrectly() {
        UUID eventId = UUID.randomUUID();
        CorporateEventNormalization norm = normWithQuestion(
            "audience", "How many attendees?");
        PlanningIssue resolved = resolvedIssue(
            "How many attendees?", "{\"value\":450}");
        when(issueRepository.findByEventIdAndSourceAndStatus(
            eq(eventId), eq(PlanningIssue.PlanningIssueSource.SYSTEM_RULE),
            eq(PlanningIssue.PlanningIssueStatus.RESOLVED))).thenReturn(List.of(resolved));

        CorporateEventNormalization result = service.mergeResolvedAnswers(eventId, norm);
        assertThat(result.clarificationQuestions()).isEmpty();
        assertThat(result.audience()).isNotNull();
        assertThat(result.audience().expectedAttendance()).isEqualTo(450);
    }

    @Nested
    class BigIdeaGeneration {

        @Mock
        private CorporateEventAIPort aiPort;
        @Mock
        private CorporateEventPlanRepository planRepository;
        @Mock
        private BriefAnalysisService briefAnalysisService;
        @Mock
        private BriefUnderstandingRepository understandingRepository;
        @Mock
        private BriefUnderstandingVersionRepository versionRepository;

        private BriefUnderstandingService understandingService;
        private BigIdeaGenerationService bigIdeaService;
        private final tools.jackson.databind.ObjectMapper mapper = JsonMapper.builder().build();

        @BeforeEach
        void setUp() {
            BriefUnderstandingAnswerMergeService mergeService =
                new BriefUnderstandingAnswerMergeService(mock(PlanningIssueRepository.class));
            understandingService = new BriefUnderstandingService(
                understandingRepository, versionRepository, mergeService);
            bigIdeaService = new BigIdeaGenerationService(
                aiPort, planRepository, briefAnalysisService, understandingService);
        }

        @Test
        void bigIdeaReadsUpdatedConfirmedNormalization() throws Exception {
            UUID planId = UUID.randomUUID();
            UUID eventId = UUID.randomUUID();
            UUID versionId = UUID.randomUUID();

            CorporateEventNormalization mergedNorm = CorporateEventNormalization.empty();
            String mergedJson = mapper.writeValueAsString(mergedNorm);

            BriefUnderstanding understanding = new BriefUnderstanding();
            understanding.setId(UUID.randomUUID());
            understanding.setPlanId(planId);
            understanding.setEventId(eventId);
            understanding.setStatus(BriefUnderstandingStatus.CONFIRMED);
            understanding.setLatestConfirmedVersionId(versionId);
            understanding.setLatestVersionNumber(1);
            understanding.setDraftJson(mergedJson);

            BriefUnderstandingVersion version = new BriefUnderstandingVersion();
            version.setId(versionId);
            version.setSnapshotJson(mergedJson);

            CorporateEventPlan plan = new CorporateEventPlan();
            plan.setId(planId);
            plan.setBigIdeaJson(null);

            when(understandingRepository.findByPlanId(planId))
                .thenReturn(Optional.of(understanding));
            when(versionRepository.findById(versionId))
                .thenReturn(Optional.of(version));
            when(planRepository.findById(planId)).thenReturn(Optional.of(plan));

            Optional<CorporateEventNormalization> norm =
                understandingService.confirmedNormalization(planId);
            assertThat(norm).isPresent();
        }

        @Test
        void unconfirmedUobBlocksBigIdeaGeneration() {
            UUID planId = UUID.randomUUID();
            UUID eventId = UUID.randomUUID();

            BriefUnderstanding understanding = new BriefUnderstanding();
            understanding.setId(UUID.randomUUID());
            understanding.setPlanId(planId);
            understanding.setEventId(eventId);
            understanding.setStatus(BriefUnderstandingStatus.DRAFT);

            when(understandingRepository.findByPlanId(planId))
                .thenReturn(Optional.of(understanding));

            assertThatThrownBy(() ->
                understandingService.confirmedNormalization(planId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Confirm the Understanding");
        }
    }

    private static CorporateEventNormalization normWithQuestion(
        String fieldPath, String question) {
        return new CorporateEventNormalization(
            null, null, null, List.of(),
            null, null, null, List.of(),
            null, null, null, null, null, null, null,
            null, null, null,
            List.of(),
            List.of(new CorporateEventNormalization.ClarificationQuestionItem(
                fieldPath, "PLANNING", "HIGH", question)),
            List.of(), null
        );
    }

    private static CorporateEventNormalization normWithQuestions(
        CorporateEventNormalization.ClarificationQuestionItem... items) {
        return new CorporateEventNormalization(
            null, null, null, List.of(),
            null, null, null, List.of(),
            null, null, null, null, null, null, null,
            null, null, null,
            List.of(),
            List.of(items),
            List.of(), null
        );
    }

    private static CorporateEventNormalization.ClarificationQuestionItem normQuestion(
        String fieldPath, String question) {
        return new CorporateEventNormalization.ClarificationQuestionItem(
            fieldPath, "PLANNING", "HIGH", question);
    }

    private static PlanningIssue resolvedIssue(String question, String answerJson) {
        PlanningIssue issue = new PlanningIssue();
        issue.setId(UUID.randomUUID());
        issue.setEventId(UUID.randomUUID());
        issue.setQuestion(question);
        issue.setAnswerJson(answerJson);
        issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
        issue.setSource(PlanningIssue.PlanningIssueSource.SYSTEM_RULE);
        return issue;
    }
}
