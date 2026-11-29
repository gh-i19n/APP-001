package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.identity.application.NotificationPreferenceService;
import org.i19n.eventorch.modules.identity.domain.model.UserNotificationPreference;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class PlanningIssueDeadlineNotificationJob {

    private static final int MAX_WARNING_DAYS = 7;

    private final PlanningIssueRepository issueRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final NotificationPreferenceService preferenceService;
    private final PlanningIssueNotificationService notificationService;
    private final ApplicationTime applicationTime;

    @Scheduled(cron = "0 0 8 * * *")
    public void run() {
        log.info("Running deadline notification job");
        Instant asOf = applicationTime.now();
        LocalDate utcToday = applicationTime.today(asOf);
        processApproachingDeadlines(utcToday, asOf);
        processOverdueItems(utcToday, asOf);
    }

    private void processApproachingDeadlines(LocalDate utcToday, Instant asOf) {
        List<PlanningIssue> candidates = issueRepository
                .findByAssignedToIsNotNullAndStatusAndDueDateBetween(
                        PlanningIssue.PlanningIssueStatus.OPEN,
                        utcToday.minusDays(1),
                        utcToday.plusDays(MAX_WARNING_DAYS + 1L));
        if (candidates.isEmpty())
            return;

        Map<UUID, List<PlanningIssue>> byAssignee = groupByAssignee(candidates);
        for (Map.Entry<UUID, List<PlanningIssue>> entry : byAssignee.entrySet()) {
            UUID assigneeId = entry.getKey();
            UserNotificationPreference pref = preferenceService.getOrCreate(assigneeId);
            if (!pref.isNotifyOnApproachingDeadline())
                continue;

            userRepository.findById(assigneeId).ifPresent(assignee -> {
                for (PlanningIssue issue : entry.getValue()) {
                    eventRepository.findById(issue.getEventId()).ifPresent(event -> {
                        var eventToday = applicationTime.todayForEventIfKnown(event, asOf);
                        if (eventToday.isEmpty()) {
                            log.warn("Skipping deadline notification for issue {}: event timezone is not set", issue.getId());
                            return;
                        }
                        long daysLeft = eventToday.get().until(issue.getDueDate()).getDays();
                        if (daysLeft >= 0 && daysLeft <= pref.getDeadlineWarningDays()) {
                            notificationService.notifyApproachingDeadline(issue, assignee, event, (int) daysLeft);
                        }
                    });
                }
            });
        }
    }

    private void processOverdueItems(LocalDate utcToday, Instant asOf) {
        List<PlanningIssue> overdue = issueRepository
                .findByAssignedToIsNotNullAndStatusAndDueDateBefore(
                        PlanningIssue.PlanningIssueStatus.OPEN,
                        utcToday.plusDays(2));
        if (overdue.isEmpty())
            return;

        Map<UUID, List<PlanningIssue>> byAssignee = groupByAssignee(overdue);
        for (Map.Entry<UUID, List<PlanningIssue>> entry : byAssignee.entrySet()) {
            UUID assigneeId = entry.getKey();
            UserNotificationPreference pref = preferenceService.getOrCreate(assigneeId);
            if (!pref.isNotifyOnOverdue())
                continue;

            userRepository.findById(assigneeId).ifPresent(assignee -> {
                Map<UUID, List<PlanningIssue>> byEvent = groupByEvent(entry.getValue());
                for (Map.Entry<UUID, List<PlanningIssue>> eventEntry : byEvent.entrySet()) {
                    eventRepository.findById(eventEntry.getKey()).ifPresent(event -> {
                        var eventToday = applicationTime.todayForEventIfKnown(event, asOf);
                        if (eventToday.isEmpty()) {
                            log.warn("Skipping overdue notifications for event {}: timezone is not set", event.getId());
                            return;
                        }
                        List<PlanningIssue> eventOverdue = eventEntry.getValue().stream()
                            .filter(issue -> issue.getDueDate() != null
                                && issue.getDueDate().isBefore(eventToday.get()))
                            .toList();
                        if (!eventOverdue.isEmpty()) {
                            notificationService.notifyOverdue(eventOverdue, assignee, event);
                        }
                    });
                }
            });
        }
    }

    private Map<UUID, List<PlanningIssue>> groupByAssignee(List<PlanningIssue> issues) {
        Map<UUID, List<PlanningIssue>> map = new HashMap<>();
        for (PlanningIssue issue : issues) {
            map.computeIfAbsent(issue.getAssignedTo(), k -> new ArrayList<>()).add(issue);
        }
        return map;
    }

    private Map<UUID, List<PlanningIssue>> groupByEvent(List<PlanningIssue> issues) {
        Map<UUID, List<PlanningIssue>> map = new HashMap<>();
        for (PlanningIssue issue : issues) {
            map.computeIfAbsent(issue.getEventId(), k -> new ArrayList<>()).add(issue);
        }
        return map;
    }
}
