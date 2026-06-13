package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanningIssueDueDateService {

    private final PlanningIssueRepository issueRepository;

    @Transactional
    public PlanningIssueResponse setDueDate(UUID eventId, UUID issueId, LocalDate dueDate) {
        PlanningIssue issue = issueRepository.findById(issueId)
            .orElseThrow(() -> new IllegalArgumentException("Issue not found: " + issueId));
        if (!issue.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Issue does not belong to this event.");
        }
        issue.setDueDate(dueDate);
        return PlanningIssueResponse.from(issueRepository.save(issue));
    }
}
