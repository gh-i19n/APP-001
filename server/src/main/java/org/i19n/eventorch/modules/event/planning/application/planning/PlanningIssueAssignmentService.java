package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.modules.identity.application.NotificationPreferenceService;
import org.i19n.eventorch.modules.identity.domain.model.UserNotificationPreference;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueAssignmentService {

    private final PlanningIssueRepository issueRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final NotificationPreferenceService preferenceService;
    private final PlanningIssueNotificationService notificationService;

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
        issue.setAssignedAt(Instant.now());
        PlanningIssue saved = issueRepository.save(issue);

        UserNotificationPreference pref = preferenceService.getOrCreate(assigneeId);
        if (pref.isNotifyOnAssignment()) {
            eventRepository.findById(eventId).ifPresent(event ->
                notificationService.notifyAssigned(saved, assignee, event)
            );
        }

        return PlanningIssueResponse.from(saved);
    }

    @Transactional
    public PlanningIssueResponse unassign(UUID eventId, UUID issueId) {
        PlanningIssue issue = findIssue(eventId, issueId);
        issue.setAssignedTo(null);
        issue.setAssignedBy(null);
        issue.setAssignedAt(null);
        return PlanningIssueResponse.from(issueRepository.save(issue));
    }

    private PlanningIssue findIssue(UUID eventId, UUID issueId) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        return issue;
    }
}
