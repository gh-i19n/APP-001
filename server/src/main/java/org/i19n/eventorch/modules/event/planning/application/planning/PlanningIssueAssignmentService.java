package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CollaborationUserPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.modules.identity.application.NotificationPreferenceService;
import org.i19n.eventorch.modules.identity.domain.model.UserNotificationPreference;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueAssignmentService {

    private final PlanningIssuePort issueRepository;
    private final CollaborationUserPort userRepository;
    private final EventCollaborationPort eventRepository;
    private final NotificationPreferenceService preferenceService;
    private final PlanningIssueNotificationService notificationService;
    private final EventCollaborationService collaborationService;
    private final ApplicationTime applicationTime;

    @Transactional
    public PlanningIssueResponse assign(
        UUID eventId,
        UUID issueId,
        UUID assigneeId,
        UUID organizationId,
        UUID assignedBy
    ) {
        PlanningIssue issue = findIssue(eventId, issueId);
        var assignee = userRepository.findByIdAndOrganizationId(assigneeId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Assignee is not a member of this organization."));

        issue.setAssignedTo(assigneeId);
        issue.setAssignedBy(assignedBy);
        issue.setAssignedAt(applicationTime.now());
        PlanningIssue saved = issueRepository.saveIssue(issue);
        var event = eventRepository.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        collaborationService.synchronizePlanningIssue(
            saved,
            event,
            assignedBy,
            "CLARIFICATION_ASSIGNED",
            "Clarification assigned"
        );
        collaborationService.notifyAssignment(saved, event, assignedBy);

        UserNotificationPreference pref = preferenceService.getOrCreate(assigneeId);
        if (pref.isNotifyOnAssignment()) {
            notificationService.notifyAssigned(saved, assignee, event);
        }

        return PlanningIssueResponse.from(
            saved, applicationTime.todayForEventIfKnown(event).orElse(null));
    }

    @Transactional
    public PlanningIssueResponse unassign(UUID eventId, UUID issueId, UUID actorId) {
        PlanningIssue issue = findIssue(eventId, issueId);
        issue.setAssignedTo(null);
        issue.setAssignedBy(null);
        issue.setAssignedAt(null);
        PlanningIssue saved = issueRepository.saveIssue(issue);
        var event = eventRepository.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        collaborationService.synchronizePlanningIssue(
            saved,
            event,
            actorId,
            "CLARIFICATION_UNASSIGNED",
            "Clarification unassigned"
        );
        return PlanningIssueResponse.from(
            saved, applicationTime.todayForEventIfKnown(event).orElse(null));
    }

    private PlanningIssue findIssue(UUID eventId, UUID issueId) {
        PlanningIssue issue = issueRepository.findIssueById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        return issue;
    }
}
