package org.i19n.eventorch.modules.event.intake.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.AudienceBreakdownItem;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ApplyBriefUnderstandingEditServiceTest {

    private final BriefUnderstandingService briefUnderstandingService = mock(BriefUnderstandingService.class);
    private final BriefUnderstandingPort understandingRepository = mock(BriefUnderstandingPort.class);
    private final EventRepository eventRepository = mock(EventRepository.class);
    private final PlanningIssueRepository planningIssueRepository = mock(PlanningIssueRepository.class);
    private final PlanningIssueAnswerSchemaFactory schemaFactory = mock(PlanningIssueAnswerSchemaFactory.class);

    private final EventProjectionService projectionService = new EventProjectionService(
            mock(EventFieldMetadataRepository.class));

    private final ApplyBriefUnderstandingEditService service = new ApplyBriefUnderstandingEditService(
            briefUnderstandingService,
            understandingRepository,
            projectionService,
            eventRepository,
            planningIssueRepository,
            schemaFactory);

    private final UUID planId = UUID.randomUUID();
    private final UUID eventId = UUID.randomUUID();
    private Event event;

    @BeforeEach
    void setUp() {
        event = new Event();
        event.setId(eventId);
        event.setName("NVIDIA Enterprise AI Innovation Launch 2027");
        event.setSlug("nvidia-enterprise-ai-innovation-launch-2027");
        event.setEventCode("NVID-C9E6");
        event.setCreatedBy(UUID.randomUUID());

        BriefUnderstanding understanding = new BriefUnderstanding();
        understanding.setPlanId(planId);
        understanding.setEventId(eventId);
        understanding.setDraftJson("{}");

        when(understandingRepository.findByPlanId(planId))
                .thenReturn(Optional.of(understanding));
        when(understandingRepository.findByEventId(eventId))
                .thenReturn(Optional.of(understanding));
        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(planningIssueRepository.findByEventIdAndSourceAndStatusAndFieldPathIn(
                eq(eventId), any(), any(), anyCollection()))
                .thenReturn(List.of());
        when(briefUnderstandingService.deserializeSnapshot(anyString()))
                .thenReturn(normalizationWithAttendance(6000));
    }

    private CorporateEventNormalization normalizationWithAttendance(int onsiteTotal) {
        Audience audience = new Audience(
                null,
                "Enterprise CIOs and CTOs",
                List.of(),
                List.of(new AudienceBreakdownItem(
                        "In-person attendees", onsiteTotal, "ONSITE", List.of())),
                null,
                null,
                null,
                null,
                null);
        return new CorporateEventNormalization(
                null, null, audience, List.of(), null, null, null, null, List.of(),
                null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null);
    }

    private Map<String, tools.jackson.databind.JsonNode> attendanceEdit() {
        return Map.of(
                "onsitePlanningCount",
                JsonMapper.builder().build().createObjectNode().numberNode(6000));
    }

    @Test
    void editConflictingWithManualEventValueRaisesOpenQuestionInsteadOfOverwriting() {
        event.setAttendeeCount(2000);

        service.patchDraftSection(planId, "audience", attendanceEdit());

        assertThat(event.getAttendeeCount()).isEqualTo(2000);

        ArgumentCaptor<PlanningIssue> issueCaptor = ArgumentCaptor.forClass(PlanningIssue.class);
        verify(planningIssueRepository).save(issueCaptor.capture());
        PlanningIssue issue = issueCaptor.getValue();
        assertThat(issue.getResolutionItemType())
                .isEqualTo(ResolutionItemType.CONFLICTING_INFORMATION);
        assertThat(issue.getFieldPath()).isEqualTo("attendeeCount");

        verify(schemaFactory).applyTo(issue);
        verify(briefUnderstandingService)
                .appendConflictContradictions(eq(planId), any());
        verify(briefUnderstandingService)
                .reconcileAudienceDerivedFields(planId, attendanceEdit().keySet());
    }

    private CorporateEventNormalization normalizationWithOnsiteBreakdown() {
        // Two on-site segments (320 + 100 = 420 on-site) plus an online segment.
        Audience audience = new Audience(
                null, "Enterprise leaders", List.of(),
                List.of(
                        new AudienceBreakdownItem("Executives", 320, "ONSITE", List.of()),
                        new AudienceBreakdownItem("Support staff", 100, "SUPPORT", List.of()),
                        new AudienceBreakdownItem("Livestream", 6000, "ONLINE", List.of())),
                null, null, null, null, null);
        return new CorporateEventNormalization(
                null, null, audience, List.of(), null, null, null, null, List.of(),
                null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null);
    }

    private Map<String, tools.jackson.databind.JsonNode> breakdownEdit() {
        // The segment editor patches "breakdown", never "onsitePlanningCount".
        return Map.of(
                "breakdown", JsonMapper.builder().build().createArrayNode());
    }

    @Test
    void editingTheBreakdownProjectsTheOnSiteTotalNotThePrimarySegment() {
        when(briefUnderstandingService.deserializeSnapshot(anyString()))
                .thenReturn(normalizationWithOnsiteBreakdown());
        event.setAttendeeCount(420); // equals the ON-SITE TOTAL (320 + 100)

        service.patchDraftSection(planId, "audience", breakdownEdit());

        // The on-site total (420) matches the event → no conflict. Had the
        // projection used the primary segment (320) or online, it would differ
        // and raise a question — this is the regression guard for the bug.
        verify(planningIssueRepository, never()).save(any());
        assertThat(event.getAttendeeCount()).isEqualTo(420);
    }

    @Test
    void breakdownEditConflictsUsingTheOnSiteTotalWhenTheEventDiffers() {
        when(briefUnderstandingService.deserializeSnapshot(anyString()))
                .thenReturn(normalizationWithOnsiteBreakdown());
        event.setAttendeeCount(999);

        service.patchDraftSection(planId, "audience", breakdownEdit());

        ArgumentCaptor<PlanningIssue> issueCaptor = ArgumentCaptor.forClass(PlanningIssue.class);
        verify(planningIssueRepository).save(issueCaptor.capture());
        PlanningIssue issue = issueCaptor.getValue();
        assertThat(issue.getFieldPath()).isEqualTo("attendeeCount");
        assertThat(issue.getProposedValue()).isEqualTo("420");
        assertThat(event.getAttendeeCount()).isEqualTo(999);
    }

    @Test
    void editFillsAnEmptyEventFieldWithoutRaisingAQuestion() {
        event.setAttendeeCount(null);

        service.patchDraftSection(planId, "audience", attendanceEdit());

        assertThat(event.getAttendeeCount()).isEqualTo(6000);
        verify(eventRepository).save(event);
        verify(planningIssueRepository, never()).save(any());
    }

    @Test
    void duplicateOpenQuestionForTheSameFieldIsNotCreatedTwice() {
        event.setAttendeeCount(2000);

        PlanningIssue existing = new PlanningIssue();
        existing.setFieldPath("attendeeCount");
        when(planningIssueRepository.findByEventIdAndSourceAndStatusAndFieldPathIn(
                eq(eventId), any(), any(), anyCollection()))
                .thenReturn(List.of(existing));

        service.patchDraftSection(planId, "audience", attendanceEdit());

        verify(planningIssueRepository, never()).save(any());
    }

    @Test
    void eventDetailsEditConflictingWithBriefFactRaisesOpenQuestion() {
        // Planner sets the event form to 3000 while the brief understanding says 6000.
        event.setAttendeeCount(3000);

        service.reconcileAfterEventDetailsUpdate(eventId, Set.of("attendeeCount"));

        assertThat(event.getAttendeeCount()).isEqualTo(3000);

        ArgumentCaptor<PlanningIssue> issueCaptor = ArgumentCaptor.forClass(PlanningIssue.class);
        verify(planningIssueRepository).save(issueCaptor.capture());
        assertThat(issueCaptor.getValue().getResolutionItemType())
                .isEqualTo(ResolutionItemType.CONFLICTING_INFORMATION);
        assertThat(issueCaptor.getValue().getFieldPath()).isEqualTo("attendeeCount");
    }

    @Test
    void eventDetailsEditAgreeingWithBriefFactSettlesTheOpenConflict() {
        // Planner sets the event form to the brief's 6000 — the open conflict is moot.
        event.setAttendeeCount(6000);

        PlanningIssue openConflict = new PlanningIssue();
        openConflict.setFieldPath("attendeeCount");
        openConflict.setSource(PlanningIssue.PlanningIssueSource.AI_INFERRED);
        openConflict.setResolutionItemType(ResolutionItemType.CONFLICTING_INFORMATION);
        openConflict.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);
        when(planningIssueRepository.findByEventIdAndSourceAndStatusAndFieldPathIn(
                eq(eventId), any(), eq(PlanningIssue.PlanningIssueStatus.OPEN), anyCollection()))
                .thenReturn(List.of(openConflict));

        service.reconcileAfterEventDetailsUpdate(eventId, Set.of("attendeeCount"));

        assertThat(openConflict.getStatus())
                .isEqualTo(PlanningIssue.PlanningIssueStatus.RESOLVED);
        assertThat(openConflict.getResolvedBy()).isEqualTo("system:event-details-update");
        assertThat(openConflict.getAnswerJson()).contains("6000");
        verify(briefUnderstandingService).applyResolvedClarifications(eventId);
    }

    @Test
    void eventDetailsEditWithoutAnUnderstandingIsANoOp() {
        when(understandingRepository.findByEventId(eventId)).thenReturn(Optional.empty());

        service.reconcileAfterEventDetailsUpdate(eventId, Set.of("attendeeCount"));

        verify(eventRepository, never()).save(any());
        verify(planningIssueRepository, never()).save(any());
    }

    @Test
    void nonProjectedSectionsDoNotTouchTheEvent() {
        service.patchDraftSection(
                planId,
                "catering",
                Map.of("style", JsonMapper.builder().build().createObjectNode().put("style", "Buffet")));

        verify(eventRepository, never()).save(any());
        verify(planningIssueRepository, never()).save(any());
    }
}
