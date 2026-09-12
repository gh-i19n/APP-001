package org.i19n.eventorch.modules.event.intake.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.AudienceDerivationCalculator;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingVersionPort;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.modules.event.planning.application.extraction.EventTypeClassifier;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BriefUnderstandingChapterConfirmationTest {

    private final BriefUnderstandingPort understandingPort = mock(BriefUnderstandingPort.class);
    private final BriefUnderstandingVersionPort versionPort = mock(BriefUnderstandingVersionPort.class);
    private final BriefUnderstandingAnswerMergeService answerMergeService = mock(
            BriefUnderstandingAnswerMergeService.class);
    private final ApplicationEventPublisher eventPublisher = mock(ApplicationEventPublisher.class);
    private final ConceptBaselineService conceptBaselineService = mock(ConceptBaselineService.class);

    // Generating the UOB also stamps the event's corporate/social type. These
    // tests cover chapter confirmation, which never reaches that path — the
    // real classifier is harmless here, and the mocked port answers "no such
    // event", so nothing is written.
    private final EventCollaborationPort eventPort = mock(EventCollaborationPort.class);

    private final BriefUnderstandingService service = new BriefUnderstandingService(
            understandingPort, versionPort, answerMergeService,
            new AudienceDerivationCalculator(), eventPublisher, conceptBaselineService,
            new EventTypeClassifier(), eventPort);

    private final UUID planId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();
    private BriefUnderstanding understanding;

    @BeforeEach
    void setUp() {
        understanding = new BriefUnderstanding();
        understanding.setId(UUID.randomUUID());
        understanding.setPlanId(planId);
        understanding.setEventId(UUID.randomUUID());
        understanding.setDraftJson("{}");
        understanding.setStatus(BriefUnderstandingStatus.DRAFT);
        when(understandingPort.findByPlanId(planId))
                .thenReturn(Optional.of(understanding));
        when(understandingPort.saveUnderstanding(any()))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(versionPort.saveVersion(any()))
                .thenAnswer(invocation -> {
                    BriefUnderstandingVersion version = invocation.getArgument(0);
                    if (version.getId() == null)
                        version.setId(UUID.randomUUID());
                    return version;
                });
        when(answerMergeService.mergeResolvedAnswers(any(), any()))
                .thenAnswer(invocation -> invocation.getArgument(1));
    }

    @Test
    void confirmingEveryChapterNeverConfirmsTheDocumentItself() {
        for (String chapter : BriefUnderstandingService.UNDERSTANDING_CHAPTERS) {
            service.confirmChapter(planId, chapter, userId);
        }

        // CONFIRMED belongs to the client's review decision, not the planner.
        assertThat(understanding.getStatus())
                .isEqualTo(BriefUnderstandingStatus.DRAFT);
        assertThat(understanding.getConfirmedBy()).isNull();
        assertThat(service.allChaptersConfirmed(planId)).isTrue();
    }

    @Test
    void confirmingAllChaptersMarksTheCanonicalSetWithoutConfirmingTheDocument() {
        BriefUnderstandingResponse response = service.confirmAllChapters(planId, userId);

        assertThat(response.confirmedChapters())
                .containsExactlyInAnyOrderElementsOf(BriefUnderstandingService.UNDERSTANDING_CHAPTERS);
        assertThat(understanding.getStatus()).isEqualTo(BriefUnderstandingStatus.DRAFT);
        assertThat(service.allChaptersConfirmed(planId)).isTrue();
    }

    @Test
    void unconfirmingAChapterReopensAClientConfirmedDocument() {
        for (String chapter : BriefUnderstandingService.UNDERSTANDING_CHAPTERS) {
            service.confirmChapter(planId, chapter, userId);
        }
        understanding.setStatus(BriefUnderstandingStatus.CONFIRMED);

        BriefUnderstandingResponse reopened = service.unconfirmChapter(planId, "uob-audience");

        assertThat(reopened.status()).isEqualTo(BriefUnderstandingStatus.DRAFT);
        assertThat(reopened.confirmedChapters()).doesNotContain("uob-audience");
        assertThat(service.allChaptersConfirmed(planId)).isFalse();
    }

    @Test
    void editingASectionReopensItsChapter() {
        service.confirmChapter(planId, "uob-identity", userId);

        BriefUnderstandingResponse afterEdit = service.patchDraftSection(
                planId, "eventIdentity",
                Map.of("eventName", tools.jackson.databind.json.JsonMapper.builder()
                        .build().getNodeFactory().stringNode("Renamed Summit")));

        assertThat(afterEdit.confirmedChapters()).doesNotContain("uob-identity");
    }

    @Test
    void unknownChapterIdsAreRejected() {
        assertThatThrownBy(() -> service.confirmChapter(planId, "uob-party", userId))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("uob-party");
    }
}
