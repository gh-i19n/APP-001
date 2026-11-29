package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Auto-resolves SYSTEM_RULE planning issues when the corresponding event field
 * is populated via the event details form. Covers the field→question direction
 * of the bidirectional resolution path (the question→field direction is handled
 * by the individual {@link ResolutionHandler} implementations).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EventFieldAutoResolveService {

    private final ApplicationTime applicationTime;

    private final PlanningIssueRepository issueRepository;

    private static final Map<String, String> EVENT_FIELD_TO_FIELD_PATH = Map.of(
        "planningBudget",  "budget.total",
        "attendeeCount",   "audience.onsitePlanningCount",
        "startDate",       "eventIdentity.dates",
        "endDate",         "eventIdentity.dates",
        "venueName",       "venueAndSpaces.venueName",
        "description",     "objectives.primaryObjective"
    );

    @Transactional
    public int autoResolveForUpdatedFields(UUID eventId, Set<String> updatedEventFields) {
        if (updatedEventFields.isEmpty()) return 0;

        List<String> fieldPaths = new ArrayList<>();
        for (String field : updatedEventFields) {
            String fp = EVENT_FIELD_TO_FIELD_PATH.get(field);
            if (fp != null) fieldPaths.add(fp);
        }
        if (fieldPaths.isEmpty()) return 0;

        List<PlanningIssue> openIssues = issueRepository
            .findByEventIdAndSourceAndStatusAndFieldPathIn(
                eventId,
                PlanningIssue.PlanningIssueSource.SYSTEM_RULE,
                PlanningIssue.PlanningIssueStatus.OPEN,
                fieldPaths
            );

        if (openIssues.isEmpty()) return 0;

        Instant now = applicationTime.now();
        for (PlanningIssue issue : openIssues) {
            issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
            issue.setResolvedBy("system:field-update");
            issue.setResolvedAt(now);
        }
        issueRepository.saveAll(openIssues);
        log.info("Auto-resolved {} SYSTEM_RULE issue(s) for event {} after field update: {}",
            openIssues.size(), eventId, fieldPaths);
        return openIssues.size();
    }
}
