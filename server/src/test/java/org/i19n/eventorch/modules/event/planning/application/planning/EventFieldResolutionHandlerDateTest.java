package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.intake.application.extraction.BriefDateNormalizer;
import org.i19n.eventorch.modules.event.planning.application.planning.ResolutionHandler.ResolutionAnswer;
import org.i19n.eventorch.modules.event.planning.application.planning.ResolutionHandler.ResolutionExecutionResult;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class EventFieldResolutionHandlerDateTest {

    private final EventFieldResolutionHandler handler = new EventFieldResolutionHandler(new BriefDateNormalizer());

    @Test
    void aRangeAnswerAppliesBothBounds() {
        Event event = eventWithDates(
            LocalDate.parse("2026-09-18"), LocalDate.parse("2026-07-31"));
        // The exact shape that used to trip chk_dates: brief range answer
        // against a manually created event whose end date is stale.
        ResolutionExecutionResult result = handler.resolve(
            event, issueFor("startDate"),
            new ResolutionAnswer("[\"2027-09-15\", \"2027-09-17\"]"));

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2027-09-15"));
        assertThat(event.getEndDate()).isEqualTo(LocalDate.parse("2027-09-17"));
        assertThat(event.datesInverted()).isFalse();
        assertThat(result.updatedFields()).contains("startDate", "endDate");
    }

    @Test
    void aSingleStartDateAfterTheStaleEndClearsTheEndAndAsksForIt() {
        Event event = eventWithDates(null, LocalDate.parse("2026-07-31"));

        ResolutionExecutionResult result = handler.resolve(
            event, issueFor("startDate"), new ResolutionAnswer("2026-09-18"));

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2026-09-18"));
        assertThat(event.getEndDate()).isNull();
        assertThat(result.followUpIssues()).hasSize(1);
        assertThat(result.followUpIssues().getFirst().fieldPath()).isEqualTo("endDate");
    }

    @Test
    void aCompatibleSingleDateLeavesTheOtherBoundAlone() {
        Event event = eventWithDates(null, LocalDate.parse("2027-09-17"));

        ResolutionExecutionResult result = handler.resolve(
            event, issueFor("startDate"), new ResolutionAnswer("2027-09-15"));

        assertThat(event.getStartDate()).isEqualTo(LocalDate.parse("2027-09-15"));
        assertThat(event.getEndDate()).isEqualTo(LocalDate.parse("2027-09-17"));
        assertThat(result.followUpIssues()).isEmpty();
        assertThat(result.updatedFields()).containsExactly("startDate");
    }

    private Event eventWithDates(LocalDate start, LocalDate end) {
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.setStartDate(start);
        event.setEndDate(end);
        return event;
    }

    private PlanningIssue issueFor(String fieldPath) {
        PlanningIssue issue = new PlanningIssue();
        issue.setFieldPath(fieldPath);
        return issue;
    }
}
