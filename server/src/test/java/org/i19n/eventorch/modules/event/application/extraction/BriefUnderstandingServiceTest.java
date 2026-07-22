package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingAnswerMergeService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.AudienceDerivationCalculator;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.domain.enums.BriefUnderstandingStatus;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstandingVersion;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingRepository;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.BriefUnderstandingVersionRepository;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import tools.jackson.databind.json.JsonMapper;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BriefUnderstandingServiceTest {

    @Mock
    private BriefUnderstandingRepository understandingRepository;

    @Mock
    private BriefUnderstandingVersionRepository versionRepository;

    @Mock
    private BriefUnderstandingAnswerMergeService answerMergeService;

    @Mock
    private AudienceDerivationCalculator audienceDerivationCalculator;

    @Mock
    private ApplicationEventPublisher events;

    @Mock
    private ConceptBaselineService conceptBaselineService;

    @InjectMocks
    private BriefUnderstandingService service;

    @Test
    void plansWithoutUnderstandingRemainOnTheLegacyPath() {
        UUID planId = UUID.randomUUID();
        when(understandingRepository.findByPlanId(planId)).thenReturn(Optional.empty());

        assertThat(service.confirmedNormalization(planId)).isEmpty();
    }

    @Test
    void unconfirmedUnderstandingCannotFeedTheBigIdea() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understanding(
            planId,
            BriefUnderstandingStatus.DRAFT,
            0
        );
        when(understandingRepository.findByPlanId(planId))
            .thenReturn(Optional.of(understanding));

        assertThatThrownBy(() -> service.confirmedNormalization(planId))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("Confirm the Understanding");
    }

    @Test
    void generatedDraftCanFeedPlanningBeforeConfirmation() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understanding(
            planId,
            BriefUnderstandingStatus.DRAFT,
            0
        );
        when(understandingRepository.findByPlanId(planId))
            .thenReturn(Optional.of(understanding));

        assertThat(service.currentDraftNormalization(planId)).isPresent();
    }

    @Test
    void confirmationCreatesAnImmutableVersionSnapshot() throws Exception {
        UUID planId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        BriefUnderstanding understanding = understanding(
            planId,
            BriefUnderstandingStatus.DRAFT,
            2
        );
        when(understandingRepository.findByPlanId(planId))
            .thenReturn(Optional.of(understanding));
        when(versionRepository.saveVersion(any(BriefUnderstandingVersion.class)))
            .thenAnswer(invocation -> {
                BriefUnderstandingVersion version = invocation.getArgument(0);
                version.setId(UUID.randomUUID());
                return version;
            });
        when(understandingRepository.saveUnderstanding(understanding)).thenReturn(understanding);

        var response = service.confirm(planId, userId);

        ArgumentCaptor<BriefUnderstandingVersion> versionCaptor =
            ArgumentCaptor.forClass(BriefUnderstandingVersion.class);
        verify(versionRepository).saveVersion(versionCaptor.capture());
        BriefUnderstandingVersion version = versionCaptor.getValue();

        assertThat(version.getVersionNumber()).isEqualTo(3);
        assertThat(version.getSnapshotJson()).isEqualTo(understanding.getDraftJson());
        assertThat(version.getSourceDocumentId())
            .isEqualTo(understanding.getCurrentDocumentId());
        assertThat(response.status()).isEqualTo(BriefUnderstandingStatus.CONFIRMED);
        assertThat(response.latestVersionNumber()).isEqualTo(3);
        assertThat(response.latestConfirmedVersionId()).isEqualTo(version.getId());
    }

    @Test
    void dismissesAnIntraDocumentContradictionByFullFieldMatch() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understandingWithDraftJson(planId, """
            {"contradictions":[
              {"field1":"programme.duration","value1":"3 days","field2":"eventIdentity.duration","value2":"1 evening","resolution":"Clarify actual duration."},
              {"field1":"a","value1":"x","field2":"b","value2":"y","resolution":"other"}
            ]}
            """);
        when(understandingRepository.findByPlanId(planId)).thenReturn(Optional.of(understanding));
        when(understandingRepository.saveUnderstanding(understanding)).thenReturn(understanding);

        var target = new CorporateEventNormalization.ContradictionItem(
            "programme.duration", "3 days", "eventIdentity.duration", "1 evening",
            "Clarify actual duration.");

        var result = service.dismissContradiction(planId, target);

        assertThat(result.content().contradictions()).hasSize(1);
        assertThat(result.content().contradictions().get(0).field1()).isEqualTo("a");
    }

    @Test
    void rejectsDismissingABriefDriftContradiction() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understandingWithDraftJson(planId, """
            {"contradictions":[
              {"field1":"eventIdentity.dates","value1":"2026-09-01","field2":"brief.eventIdentity.dates","value2":"2026-09-15","resolution":"Which date is correct?"}
            ]}
            """);
        when(understandingRepository.findByPlanId(planId)).thenReturn(Optional.of(understanding));

        var target = new CorporateEventNormalization.ContradictionItem(
            "eventIdentity.dates", "2026-09-01", "brief.eventIdentity.dates",
            "2026-09-15", "Which date is correct?");

        assertThatThrownBy(() -> service.dismissContradiction(planId, target))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Open Questions");
    }

    @Test
    void dismissingAnAlreadyRemovedContradictionIsAHarmlessNoOp() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understandingWithDraftJson(planId,
            "{\"contradictions\":[]}");
        when(understandingRepository.findByPlanId(planId)).thenReturn(Optional.of(understanding));
        when(understandingRepository.saveUnderstanding(understanding)).thenReturn(understanding);

        var target = new CorporateEventNormalization.ContradictionItem(
            "a", "1", "b", "2", "already gone");

        var result = service.dismissContradiction(planId, target);

        assertThat(result.content().contradictions()).isEmpty();
    }

    @Test
    void acknowledgingAnAssumptionClearsNeedsReviewButKeepsTheAssumption() throws Exception {
        UUID planId = UUID.randomUUID();
        BriefUnderstanding understanding = understandingWithDraftJson(planId, """
            {"assumptions":[
              {"assumption":"Hybrid format assumed.","basis":"Brief mentions remote attendees.","needsReview":true},
              {"assumption":"Standard catering.","basis":null,"needsReview":true}
            ]}
            """);
        when(understandingRepository.findByPlanId(planId)).thenReturn(Optional.of(understanding));
        when(understandingRepository.saveUnderstanding(understanding)).thenReturn(understanding);

        var target = new CorporateEventNormalization.AssumptionItem(
            "Hybrid format assumed.", "Brief mentions remote attendees.", true);

        var result = service.acknowledgeAssumption(planId, target);

        assertThat(result.content().assumptions()).hasSize(2);
        var acknowledged = result.content().assumptions().stream()
            .filter(a -> a.assumption().equals("Hybrid format assumed."))
            .findFirst().orElseThrow();
        assertThat(acknowledged.needsReview()).isFalse();
        var untouched = result.content().assumptions().stream()
            .filter(a -> a.assumption().equals("Standard catering."))
            .findFirst().orElseThrow();
        assertThat(untouched.needsReview()).isTrue();
    }

    private static BriefUnderstanding understandingWithDraftJson(UUID planId, String draftJson) {
        BriefUnderstanding understanding = new BriefUnderstanding();
        understanding.setId(UUID.randomUUID());
        understanding.setPlanId(planId);
        understanding.setEventId(UUID.randomUUID());
        understanding.setStatus(BriefUnderstandingStatus.DRAFT);
        understanding.setDraftJson(draftJson);
        return understanding;
    }

    private static BriefUnderstanding understanding(
        UUID planId,
        BriefUnderstandingStatus status,
        int versionNumber
    ) throws Exception {
        BriefUnderstanding understanding = new BriefUnderstanding();
        understanding.setId(UUID.randomUUID());
        understanding.setPlanId(planId);
        understanding.setEventId(UUID.randomUUID());
        understanding.setCurrentDocumentId(UUID.randomUUID());
        understanding.setStatus(status);
        understanding.setLatestVersionNumber(versionNumber);
        understanding.setDraftJson(
            JsonMapper.builder().build().writeValueAsString(
                CorporateEventNormalization.empty()
            )
        );
        return understanding;
    }
}
