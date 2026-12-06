package org.i19n.eventorch.modules.event.intake.application;

import org.i19n.eventorch.modules.event.intake.application.extraction.BriefDateNormalizer;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionMode;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class EventProjectionServiceTest {

    private final EventFieldMetadataRepository metadataRepository =
        mock(EventFieldMetadataRepository.class);

    // The service stamps field metadata with the application clock, so a fixed
    // clock keeps those timestamps deterministic for every test in this class.
    private final ApplicationTime applicationTime =
        new ApplicationTime(Clock.fixed(Instant.parse("2027-01-01T00:00:00Z"), ZoneOffset.UTC));

    private final EventProjectionService service =
        new EventProjectionService(applicationTime, metadataRepository, new BriefDateNormalizer());

    @Test
    void explicitBriefFieldsDoNotOverrideManualEventValues() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Manual Launch Event");
        event.setSlug("manual-launch-event");
        event.setEventCode("MANU-1234");
        event.setCreatedBy(UUID.randomUUID());
        event.setAttendeeCount(250);

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "audience.onsitePlanningCount",
                "400",
                null,
                "Audience",
                "Expected attendance: 400"
            ))
        );

        assertThat(event.getAttendeeCount()).isEqualTo(250);
        assertThat(result.appliedFields()).isEmpty();
        assertThat(result.newIssues()).hasSize(1);

        PlanningIssue issue = result.newIssues().getFirst();
        assertThat(issue.getEventId()).isEqualTo(eventId);
        assertThat(issue.getResolutionItemType())
            .isEqualTo(ResolutionItemType.CONFLICTING_INFORMATION);
        assertThat(issue.getFieldPath()).isEqualTo("attendeeCount");
        assertThat(issue.getResolutionMode()).isEqualTo(ResolutionMode.NUMBER);
        assertThat(issue.getQuestion())
            .contains("uploaded brief")
            .contains("400")
            .contains("event form")
            .contains("250");

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void authoritativeModeOverwritesAConflictingEventValueWithoutRaisingAnIssue() {
        // When the Brief Understanding is the source of truth (planner UOB edit),
        // a differing value overwrites the downstream event field rather than
        // raising a form-vs-UOB contradiction.
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Manual Launch Event");
        event.setSlug("manual-launch-event");
        event.setEventCode("MANU-1234");
        event.setCreatedBy(UUID.randomUUID());
        event.setAttendeeCount(250);

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "audience.onsitePlanningCount",
                "400",
                null,
                "Audience",
                "Expected attendance: 400"
            )),
            EventProjectionService.ProjectionMode.AUTHORITATIVE
        );

        assertThat(event.getAttendeeCount()).isEqualTo(400);
        assertThat(result.appliedFields()).contains("attendeeCount");
        assertThat(result.newIssues()).isEmpty();

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void attendeeCountDoesNotConflictWhenBriefContainsMatchingInPersonSegment() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Hybrid Forum");
        event.setSlug("hybrid-forum");
        event.setEventCode("HYBRID");
        event.setCreatedBy(UUID.randomUUID());
        event.setAttendeeCount(2000);

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "audience.onsitePlanningCount",
                "2000 in person; 75000 online registrations; 250 speakers, partners, media and production personnel onsite",
                null,
                "Audience",
                "2000 in person; 75000 online registrations; 250 speakers, partners, media and production personnel onsite"
            ))
        );

        assertThat(event.getAttendeeCount()).isEqualTo(2000);
        assertThat(result.appliedFields()).isEmpty();
        assertThat(result.newIssues()).isEmpty();

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void venueAddressDoesNotConflictWhenBriefOnlyContainsCityFragment() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Partner Forum");
        event.setSlug("partner-forum");
        event.setEventCode("PARTNER");
        event.setCreatedBy(UUID.randomUUID());
        event.setVenueAddress("150 West San Carlos Street, San Jose, California, USA");

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "venueAndSpaces.venueAddress",
                "San Jose",
                null,
                "Venue",
                "San Jose"
            ))
        );

        assertThat(event.getVenueAddress())
            .isEqualTo("150 West San Carlos Street, San Jose, California, USA");
        assertThat(result.appliedFields()).isEmpty();
        assertThat(result.newIssues()).isEmpty();

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void venueAddressDoesNotConflictWhenBriefOnlyContainsCountryAlias() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Partner Forum");
        event.setSlug("partner-forum");
        event.setEventCode("PARTNER");
        event.setCreatedBy(UUID.randomUUID());
        event.setVenueAddress("150 West San Carlos Street, San Jose, California, USA");

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "venueAndSpaces.venueAddress",
                "United States",
                null,
                "Venue",
                "United States"
            ))
        );

        assertThat(event.getVenueAddress())
            .isEqualTo("150 West San Carlos Street, San Jose, California, USA");
        assertThat(result.appliedFields()).isEmpty();
        assertThat(result.newIssues()).isEmpty();

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void conflictingBriefFieldsBecomePlanningIssuesWithoutMutatingEvent() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Existing event");
        event.setSlug("existing-event");
        event.setEventCode("EXISTING");
        event.setCreatedBy(UUID.randomUUID());
        event.setStartDate(LocalDate.parse("2026-09-25"));

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.conflictingField(
                "eventIdentity.dates",
                "2026-09-26",
                "Contradictions",
                "2026-09-25 / 2026-09-26",
                "Which event date should the plan use?"
            ))
        );

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2026-09-25"));
        assertThat(result.appliedFields()).isEmpty();
        assertThat(result.newIssues()).hasSize(1);

        PlanningIssue issue = result.newIssues().getFirst();
        assertThat(issue.getEventId()).isEqualTo(eventId);
        assertThat(issue.getQuestion()).isEqualTo("Which event date should the plan use?");
        assertThat(issue.getResolutionItemType())
            .isEqualTo(ResolutionItemType.CONFLICTING_INFORMATION);
        assertThat(issue.getResolutionMode()).isEqualTo(ResolutionMode.DATE);
        assertThat(issue.getFieldPath()).isEqualTo("startDate");

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void dateRangeValueDoesNotConflictWithMatchingFormDates() {
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setStartDate(LocalDate.parse("2027-09-15"));
        event.setEndDate(LocalDate.parse("2027-09-17"));

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "eventIdentity.dates",
                "[\"2027-09-15\", \"2027-09-17\"]",
                null,
                "Event Overview",
                "15–17 September 2027"
            ))
        );

        assertThat(result.newIssues()).isEmpty();
        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2027-09-15"));
    }

    @Test
    void dateRangeValueFillsAnEmptyStartDateWithTheEarliestDay() {
        Event event = new Event();
        event.setId(UUID.randomUUID());

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "eventIdentity.dates",
                "[\"2027-09-15\", \"2027-09-17\"]",
                null,
                "Event Overview",
                "15–17 September 2027"
            ))
        );

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2027-09-15"));
        assertThat(result.appliedFields()).isNotEmpty();
        assertThat(result.newIssues()).isEmpty();
    }

    @Test
    void dateRangeValueStillConflictsWhenTheFormStartDateDisagrees() {
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setStartDate(LocalDate.parse("2027-10-01"));

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "eventIdentity.dates",
                "[\"2027-09-15\", \"2027-09-17\"]",
                null,
                "Event Overview",
                "15–17 September 2027"
            ))
        );

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2027-10-01"));
        assertThat(result.newIssues()).hasSize(1);
        assertThat(result.newIssues().getFirst().getFieldPath())
            .isEqualTo("startDate");
    }

    @Test
    void formattedBriefBudgetDoesNotConflictWithEqualEventFormAmount() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Tokyo Summit");
        event.setSlug("tokyo-summit");
        event.setEventCode("TOKYO-1");
        event.setCreatedBy(UUID.randomUUID());
        event.setPlanningCurrency("JPY");
        event.setPlanningBudget(new BigDecimal("26000000"));

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "budget.total",
                "¥26,000,000",
                null,
                "Budget",
                "Planning budget: ¥26,000,000"
            ))
        );

        assertThat(event.getPlanningBudget()).isEqualByComparingTo("26000000");
        assertThat(result.newIssues()).isEmpty();

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void differingBriefBudgetStillConflictsAndFormatsTheEventFormValue() {
        UUID eventId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setName("Tokyo Summit");
        event.setSlug("tokyo-summit");
        event.setEventCode("TOKYO-2");
        event.setCreatedBy(UUID.randomUUID());
        event.setPlanningCurrency("JPY");
        event.setPlanningBudget(new BigDecimal("26000000"));

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.explicitField(
                "budget.total",
                "¥30,000,000",
                null,
                "Budget",
                "Planning budget: ¥30,000,000"
            ))
        );

        assertThat(event.getPlanningBudget()).isEqualByComparingTo("26000000");
        assertThat(result.newIssues()).hasSize(1);
        assertThat(result.newIssues().getFirst().getQuestion())
            .contains("¥30,000,000")
            .contains("¥26,000,000")
            .doesNotContain("26000000");

        verify(metadataRepository).saveAll(anyList());
    }

    @Test
    void unmappedContradictionsStillBecomePlanningIssues() {
        Event event = new Event();
        event.setId(UUID.randomUUID());

        EventProjectionService.ProjectionResult result = service.apply(
            event,
            List.of(BriefExtractionResult.ExtractedField.conflictingField(
                "budget.categories",
                "Two different allocations",
                "Contradictions",
                "Venue 40% / Venue 25%",
                "Which budget allocation is correct?"
            ))
        );

        assertThat(result.newIssues()).hasSize(1);
        PlanningIssue issue = result.newIssues().getFirst();
        assertThat(issue.getQuestion()).isEqualTo("Which budget allocation is correct?");
        assertThat(issue.getResolutionItemType())
            .isEqualTo(ResolutionItemType.CONFLICTING_INFORMATION);
        assertThat(issue.getFieldPath()).isEqualTo("budget.categories");
        assertThat(issue.getResolutionMode()).isEqualTo(ResolutionMode.TEXT);
    }
}
