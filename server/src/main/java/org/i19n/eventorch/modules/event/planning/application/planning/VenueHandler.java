package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Slf4j
public class VenueHandler implements ResolutionHandler {

    @Override
    public boolean supports(PlanningIssue issue) {
        if ("venueAndSpaces.venueName".equals(issue.getFieldPath())) return true;
        if ("venueName".equals(issue.getFieldPath()) || "venueAddress".equals(issue.getFieldPath())) return true;
        if (issue.getResolutionItemType() == null) return false;
        String question = issue.getQuestion() != null ? issue.getQuestion().toLowerCase() : "";
        return (issue.getResolutionItemType() ==
                org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.MISSING_INFORMATION
                || issue.getResolutionItemType() ==
                    org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType.AMBIGUOUS_INFORMATION)
            && (question.contains("venue") || question.contains("location")
                || question.contains("space") || question.contains("place"));
    }

    @Override
    public ResolutionExecutionResult resolve(Event event, PlanningIssue issue, ResolutionAnswer answer) {
        try {
            String value = coerceString(answer.value());
            if (value == null || value.isBlank()) {
                return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
            }
            String fieldPath = issue.getFieldPath();
            if ("venueAddress".equals(fieldPath)) {
                event.setVenueAddress(value.trim());
                return new ResolutionExecutionResult(
                    List.of("venueAddress"),
                    List.of("venue", "branding", "logistics"),
                    List.of("planningSnapshot", "venueRequirements"),
                    List.of()
                );
            }
            event.setVenueName(value.trim());
            return new ResolutionExecutionResult(
                List.of("venueName"),
                List.of("venue", "catering", "branding", "logistics"),
                List.of("planningSnapshot", "venueRequirements"),
                List.of()
            );
        } catch (Exception e) {
            log.warn("Failed to apply venue from resolution ({}).", e.getClass().getSimpleName());
        }
        return new ResolutionExecutionResult(List.of(), List.of(), List.of(), List.of());
    }

    private String coerceString(Object value) {
        if (value instanceof String s) return s;
        if (value != null) return value.toString();
        return null;
    }
}
