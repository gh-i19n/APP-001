package org.i19n.eventorch.modules.event.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanningIssueAssignmentService {

    private final PlanningIssueRepository issueRepository;
    private final UserRepository userRepository;

    @Transactional
    public PlanningIssueResponse assign(
        UUID eventId,
        UUID issueId,
        UUID assigneeId,
        UUID organizationId,
        UUID assignedBy
    ) {
        PlanningIssue issue = findIssue(eventId, issueId);
        userRepository.findByIdAndOrganizationId(assigneeId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException("Assignee is not a member of this organization."));

        issue.setAssignedTo(assigneeId);
        issue.setAssignedBy(assignedBy);
        issue.setAssignedAt(Instant.now());
        return PlanningIssueResponse.from(issueRepository.save(issue));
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
