package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Slf4j
public class AttendeeCountHandler implements ResolutionHandler {

    @Override
    public boolean supports(PlanningIssue issue) {
        if ("audience.expectedAttendance".equals(issue.getFieldPath())) return true;
        if (issue.getResolutionItemType() == null) return false;
        String question = issue.getQuestion() != null ? issue.getQuestion().toLowerCase() : "";
        return issue.getResolutionItemType() ==
            org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.MISSING_INFORMATION
            || issue.getResolutionItemType() ==
                org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.AMBIGUOUS_INFORMATION
            || question.contains("attendee") || question.contains("attendance")
            || question.contains("guest count") || question.contains("participant");
    }

    @Override
    public ResolutionExecutionResult resolve(Event event, PlanningIssue issue, ResolutionAnswer answer) {
        try {
            Integer count = coerceInt(answer.value());
            if (count != null && count > 0) {
                event.setAttendeeCount(count);
                return new ResolutionExecutionResult(
                    List.of("attendeeCount"),
                    List.of("venue", "catering", "registration", "security", "accommodation", "transport"),
                    List.of("planningSnapshot", "capacityRequirements"),
                    List.of()
                );
            }
        } catch (Exception e) {
            log.warn("Failed to apply attendee count from resolution: {}", e.getMessage());
        }
        return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
    }

    private Integer coerceInt(Object value) {
        if (value instanceof Integer i) return i;
        if (value instanceof Long l) return l.intValue();
        if (value instanceof Number n) return n.intValue();
        if (value instanceof String s) {
            try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) {}
        }
        return null;
    }
}
