package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;

import java.util.List;
import java.util.UUID;

public interface ResolutionHandler {

    boolean supports(PlanningIssue issue);

    ResolutionExecutionResult resolve(Event event, PlanningIssue issue, ResolutionAnswer answer);

    record ResolutionAnswer(Object value) {}

    record ResolutionExecutionResult(
        List<String> updatedFields,
        List<String> recalculate,
        List<String> invalidate,
        List<FollowUpIssue> followUpIssues
    ) {}

    record FollowUpIssue(
        String fieldPath,
        String question,
        PlanningIssue.PlanningIssueSeverity severity
    ) {}
}
