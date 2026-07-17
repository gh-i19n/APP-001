package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConceptApprovalSnapshotServiceTest {

    @Mock
    private CorporateEventPlanRepository planRepository;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private BigIdeaGenerationService bigIdeaGenerationService;

    @Mock
    private PlanObjectiveService planObjectiveService;

    @Mock
    private BriefUnderstandingService briefUnderstandingService;

    @Mock
    private BudgetEstimateService budgetEstimateService;

    @InjectMocks
    private ConceptApprovalSnapshotService service;

    @Test
    void buildSnapshotAssemblesEventBigIdeaObjectivesAndScope() {
        UUID eventId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setName("Slice A Verification Summit");
        event.setStartDate(LocalDate.of(2026, 9, 15));
        event.setVenueName("Grand Convention Hall");
        event.setAttendeeCount(250);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);

        BigIdea bigIdea = mock(BigIdea.class);
        when(bigIdea.theme()).thenReturn("The Living Proof");
        when(bigIdea.tagline()).thenReturn("See it. Try it. Trust it.");
        when(bigIdea.keyMessage()).thenReturn("The concept works end-to-end.");
        when(bigIdea.businessObjective()).thenReturn("Validate the concept with real client sign-off.");

        PlanObjectiveService.ObjectiveDto objective = new PlanObjectiveService.ObjectiveDto(
            UUID.randomUUID(), 0, "Grow enterprise pipeline", "Lead generation",
            "500 leads", "CRM export", 1
        );

        CorporateEventNormalization.Scope scope = new CorporateEventNormalization.Scope(
            List.of("Keynote stage"), List.of("Post-event editing"), List.of("Run-of-show document")
        );
        CorporateEventNormalization briefContent = new CorporateEventNormalization(
            null, null, null, List.of(), null, null, scope, null,
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), null
        );

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.of(plan));
        when(bigIdeaGenerationService.getBigIdea(planId)).thenReturn(bigIdea);
        when(planObjectiveService.getObjectives(planId)).thenReturn(List.of(objective));
        when(briefUnderstandingService.currentDraftNormalization(planId)).thenReturn(Optional.of(briefContent));

        ConceptApprovalSnapshotService.ConceptApprovalSnapshot snapshot = service.buildSnapshot(eventId);

        assertThat(snapshot.eventName()).isEqualTo("Slice A Verification Summit");
        assertThat(snapshot.venueName()).isEqualTo("Grand Convention Hall");
        assertThat(snapshot.attendeeCount()).isEqualTo(250);
        assertThat(snapshot.bigIdeaTheme()).isEqualTo("The Living Proof");
        assertThat(snapshot.bigIdeaTagline()).isEqualTo("See it. Try it. Trust it.");
        assertThat(snapshot.objectives()).hasSize(1);
        assertThat(snapshot.objectives().get(0).text()).isEqualTo("Grow enterprise pipeline");
        assertThat(snapshot.objectives().get(0).target()).isEqualTo("500 leads");
        assertThat(snapshot.scopeInclusions()).containsExactly("Keynote stage");
        assertThat(snapshot.scopeExclusions()).containsExactly("Post-event editing");
    }

    @Test
    void buildSnapshotDegradesGracefullyWithNoBigIdeaOrScope() {
        UUID eventId = UUID.randomUUID();
        UUID planId = UUID.randomUUID();

        Event event = new Event();
        event.setId(eventId);
        event.setName("Bare Event");

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(planId);
        plan.setEventId(eventId);

        when(eventRepository.findById(eventId)).thenReturn(Optional.of(event));
        when(planRepository.findFirstByEventIdOrderByCreatedAtDesc(eventId)).thenReturn(Optional.of(plan));
        when(bigIdeaGenerationService.getBigIdea(planId)).thenReturn(null);
        when(planObjectiveService.getObjectives(planId)).thenReturn(List.of());
        when(briefUnderstandingService.currentDraftNormalization(planId)).thenReturn(Optional.empty());

        ConceptApprovalSnapshotService.ConceptApprovalSnapshot snapshot = service.buildSnapshot(eventId);

        assertThat(snapshot.eventName()).isEqualTo("Bare Event");
        assertThat(snapshot.bigIdeaTheme()).isNull();
        assertThat(snapshot.objectives()).isEmpty();
        assertThat(snapshot.scopeInclusions()).isEmpty();
    }
}
