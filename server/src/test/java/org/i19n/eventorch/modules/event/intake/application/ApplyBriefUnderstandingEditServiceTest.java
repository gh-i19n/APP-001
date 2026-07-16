package org.i19n.eventorch.modules.event.intake.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.AudienceBreakdownItem;
import org.i19n.eventorch.modules.event.intake.application.port.BriefUnderstandingPort;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefUnderstanding;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The Brief Understanding is the single source of truth for brief-derived
 * fields. A planner edit to a UOB section is projected onto the downstream
 * Event authoritatively — it overwrites the mapped field and never raises a
 * form-vs-UOB contradiction. Data flows one way: brief → UOB → event.
 */
class ApplyBriefUnderstandingEditServiceTest {

    private final BriefUnderstandingService briefUnderstandingService = mock(BriefUnderstandingService.class);
    private final BriefUnderstandingPort understandingRepository = mock(BriefUnderstandingPort.class);
    private final EventRepository eventRepository = mock(EventRepository.class);

    private final EventProjectionService projectionService = new EventProjectionService(
            mock(EventFieldMetadataRepository.class));

    private final ApplyBriefUnderstandingEditService service = new ApplyBriefUnderstandingEditService(
            briefUnderstandingService,
            understandingRepository,
            projectionService,
            eventRepository);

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
                null, null, audience, List.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null);
    }

    private Map<String, tools.jackson.databind.JsonNode> attendanceEdit() {
        return Map.of(
                "onsitePlanningCount",
                JsonMapper.builder().build().createObjectNode().numberNode(6000));
    }

    @Test
    void uobEditAuthoritativelyOverwritesAConflictingEventValue() {
        // The UOB is the source of truth: an edit overwrites the downstream
        // event field rather than raising a contradiction against it.
        event.setAttendeeCount(2000);

        service.patchDraftSection(planId, "audience", attendanceEdit());

        assertThat(event.getAttendeeCount()).isEqualTo(6000);
        verify(eventRepository).save(event);
        verify(briefUnderstandingService, never())
                .appendConflictContradictions(any(), any());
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
                null, null, audience, List.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null);
    }

    private Map<String, tools.jackson.databind.JsonNode> breakdownEdit() {
        // The segment editor patches "breakdown", never "onsitePlanningCount".
        return Map.of(
                "breakdown", JsonMapper.builder().build().createArrayNode());
    }

    @Test
    void breakdownEditProjectsTheOnSiteTotalNotThePrimarySegment() {
        when(briefUnderstandingService.deserializeSnapshot(anyString()))
                .thenReturn(normalizationWithOnsiteBreakdown());
        event.setAttendeeCount(999);

        service.patchDraftSection(planId, "audience", breakdownEdit());

        // Authoritatively overwritten with the ON-SITE TOTAL (320 + 100 = 420),
        // not the primary segment (320) or the online segment — the regression
        // guard for the breakdown-projection bug.
        assertThat(event.getAttendeeCount()).isEqualTo(420);
        verify(briefUnderstandingService, never())
                .appendConflictContradictions(any(), any());
    }

    @Test
    void editFillsAnEmptyEventField() {
        event.setAttendeeCount(null);

        service.patchDraftSection(planId, "audience", attendanceEdit());

        assertThat(event.getAttendeeCount()).isEqualTo(6000);
        verify(eventRepository).save(event);
    }

    @Test
    void hasUnderstandingReflectsWhetherAUobExists() {
        assertThat(service.hasUnderstanding(eventId)).isTrue();

        UUID other = UUID.randomUUID();
        when(understandingRepository.findByEventId(other)).thenReturn(Optional.empty());
        assertThat(service.hasUnderstanding(other)).isFalse();
    }

    @Test
    void nonProjectedSectionsDoNotTouchTheEvent() {
        service.patchDraftSection(
                planId,
                "catering",
                Map.of("style", JsonMapper.builder().build().createObjectNode().put("style", "Buffet")));

        verify(eventRepository, never()).save(any());
    }
}
