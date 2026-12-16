package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

@Component
@Slf4j
public class DateRangeHandler implements ResolutionHandler {

    @Override
    public boolean supports(PlanningIssue issue) {
        if ("eventIdentity.dates".equals(issue.getFieldPath())) return true;
        if ("startDate".equals(issue.getFieldPath()) || "endDate".equals(issue.getFieldPath())) return true;
        if (issue.getResolutionItemType() == null) return false;
        String question = issue.getQuestion() != null ? issue.getQuestion().toLowerCase() : "";
        return (question.contains("date") || question.contains("when")
                || question.contains("schedule") || question.contains("timeline")
                || question.contains("deadline"))
            && (issue.getResolutionItemType() ==
                org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.MISSING_INFORMATION
                || issue.getResolutionItemType() ==
                    org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.AMBIGUOUS_INFORMATION);
    }

    @Override
    public ResolutionExecutionResult resolve(Event event, PlanningIssue issue, ResolutionAnswer answer) {
        try {
            if (answer.value() instanceof List<?> dates && dates.size() >= 2) {
                LocalDate start = parseDate(dates.get(0));
                LocalDate end = parseDate(dates.get(1));
                if (start != null && end != null) {
                    // Answers may arrive unordered; the range is one fact.
                    event.setStartDate(start.isBefore(end) ? start : end);
                    event.setEndDate(start.isBefore(end) ? end : start);
                    return new ResolutionExecutionResult(
                        List.of("startDate", "endDate"),
                        List.of("venue", "accommodation", "transport", "programme"),
                        List.of("planningSnapshot", "timelineConstraints"),
                        List.of()
                    );
                }
            }
            if (answer.value() instanceof String dateStr) {
                LocalDate date = parseDate(dateStr);
                if (date != null) {
                    event.setStartDate(date);
                    if (event.datesInverted()) {
                        // The old end date predates the confirmed start; the
                        // follow-up below re-asks for it.
                        event.setEndDate(null);
                    }
                    return new ResolutionExecutionResult(
                        List.of("startDate"),
                        List.of("venue", "accommodation", "transport"),
                        List.of("planningSnapshot"),
                        List.of(new FollowUpIssue("endDate",
                            "When does the event end?",
                            PlanningIssue.PlanningIssueSeverity.MEDIUM))
                    );
                }
            }
        } catch (Exception e) {
            log.warn("Failed to apply date from resolution ({}).", e.getClass().getSimpleName());
        }
        return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
    }

    private LocalDate parseDate(Object value) {
        if (value == null) return null;
        if (value instanceof LocalDate ld) return ld;
        try {
            return LocalDate.parse(value.toString().trim());
        } catch (DateTimeParseException e) {
            return null;
        }
    }
}
