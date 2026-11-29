package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanningIssueDueDateService {

    private final PlanningIssuePort issueRepository;
    private final EventCollaborationPort eventRepository;
    private final EventCollaborationService collaborationService;
    private final ApplicationTime applicationTime;

    @Transactional
    public PlanningIssueResponse setDueDate(
        UUID eventId,
        UUID issueId,
        LocalDate dueDate,
        UUID actorId
    ) {
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        issue.setDueDate(dueDate);
        PlanningIssue saved = issueRepository.saveIssue(issue);
        var event = eventRepository.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        collaborationService.synchronizePlanningIssue(
            saved,
            event,
            actorId,
            "CLARIFICATION_DUE_DATE_CHANGED",
            dueDate == null ? "Clarification due date cleared" : "Clarification due date updated"
        );
        return PlanningIssueResponse.from(
            saved, applicationTime.todayForEventIfKnown(event).orElse(null));
    }
}
