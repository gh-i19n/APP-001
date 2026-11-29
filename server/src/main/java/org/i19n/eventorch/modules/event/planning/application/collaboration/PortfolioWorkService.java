package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionItemType;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.time.LocalDate;
import java.time.Instant;

/**
 * Orchestrates the org-wide "my work" view: joins {@link EventCollaborationService}'s
 * task union and clarification/conflict {@link PlanningIssue}s to
 * {@link EventService}'s event lookup so the portfolio (Events list) page
 * can show which event each item belongs to. Kept as a separate service —
 * rather than folding this into either side — because {@link EventService}
 * already depends on {@link EventCollaborationService} (for
 * lifecycle-transition side effects); having EventCollaborationService
 * depend back on EventService here would be circular.
 */
@Service
@RequiredArgsConstructor
public class PortfolioWorkService {

    private static final Set<PlanningIssue.PlanningIssueStatus> OPEN_STATUSES = Set.of(
        PlanningIssue.PlanningIssueStatus.OPEN,
        PlanningIssue.PlanningIssueStatus.ANSWERED,
        PlanningIssue.PlanningIssueStatus.REOPENED,
        PlanningIssue.PlanningIssueStatus.ESCALATED
    );

    /** One task enriched with the event it belongs to, for cross-event rendering. */
    public record MyTask(
        Task task,
        String eventName,
        String eventSlug,
        EventStatus eventStatus,
        LocalDate eventToday
    ) {
    }

    /** One clarification/conflict issue enriched with its event, for cross-event rendering. */
    public record MyIssue(
        PlanningIssue issue,
        String eventName,
        String eventSlug,
        EventStatus eventStatus,
        LocalDate eventToday
    ) {
    }

    private final EventCollaborationService collaborationService;
    private final EventService eventService;
    private final PlanningIssuePort planningIssuePort;
    private final ApplicationTime applicationTime;

    @Transactional(readOnly = true)
    public List<MyTask> listMyWorkAcrossOrg(UUID organizationId, UUID userId) {
        List<Task> items = collaborationService.listMyWorkAcrossOrg(organizationId, userId);
        Map<UUID, Event> eventsById = eventService.findEventsByIds(
            items.stream().map(Task::getEventId).distinct().toList());
        Map<UUID, LocalDate> eventTodayById = eventTodayById(eventsById, applicationTime.now());
        return items.stream()
            .map(item -> new MyTask(
                item,
                eventNameOf(eventsById, item.getEventId()),
                eventSlugOf(eventsById, item.getEventId()),
                eventStatusOf(eventsById, item.getEventId()),
                eventTodayById.get(item.getEventId())
            ))
            .toList();
    }

    /**
     * Clarification/conflict issues assigned to this user, across every
     * event in the organization — the same class of item
     * ClarificationQuestionsPanel resolves per-event (source SYSTEM_RULE, or
     * AI_INFERRED + CONFLICTING_INFORMATION), filtered here to just this
     * user's assignment for the "your open items" view.
     */
    @Transactional(readOnly = true)
    public List<MyIssue> listMyAssignedIssuesAcrossOrg(UUID organizationId, UUID userId) {
        List<PlanningIssue> issues = clarificationIssuesForOrg(organizationId).stream()
            .filter(issue -> userId.equals(issue.getAssignedTo()))
            .toList();
        return enrichIssues(issues);
    }

    /**
     * Unassigned clarification/conflict issues across the organization — an
     * event-level blocker nobody has claimed yet, surfaced as a "needs your
     * attention" signal rather than personal work.
     */
    @Transactional(readOnly = true)
    public List<MyIssue> listUnassignedIssuesAcrossOrg(UUID organizationId) {
        List<PlanningIssue> issues = clarificationIssuesForOrg(organizationId).stream()
            .filter(issue -> issue.getAssignedTo() == null)
            .toList();
        return enrichIssues(issues);
    }

    private List<PlanningIssue> clarificationIssuesForOrg(UUID organizationId) {
        return planningIssuePort.findOpenIssuesForOrganization(organizationId, OPEN_STATUSES).stream()
            .filter(PortfolioWorkService::isClarificationQuestion)
            .toList();
    }

    private static boolean isClarificationQuestion(PlanningIssue issue) {
        if (issue.getSource() == PlanningIssue.PlanningIssueSource.SYSTEM_RULE) return true;
        return issue.getSource() == PlanningIssue.PlanningIssueSource.AI_INFERRED
            && issue.getResolutionItemType() == ResolutionItemType.CONFLICTING_INFORMATION;
    }

    private List<MyIssue> enrichIssues(List<PlanningIssue> issues) {
        Map<UUID, Event> eventsById = eventService.findEventsByIds(
            issues.stream().map(PlanningIssue::getEventId).distinct().toList());
        Map<UUID, LocalDate> eventTodayById = eventTodayById(eventsById, applicationTime.now());
        return issues.stream()
            .map(issue -> new MyIssue(
                issue,
                eventNameOf(eventsById, issue.getEventId()),
                eventSlugOf(eventsById, issue.getEventId()),
                eventStatusOf(eventsById, issue.getEventId()),
                eventTodayById.get(issue.getEventId())
            ))
            .toList();
    }

    private static String eventNameOf(Map<UUID, Event> eventsById, UUID eventId) {
        Event event = eventsById.get(eventId);
        return event != null ? event.getName() : null;
    }

    private static String eventSlugOf(Map<UUID, Event> eventsById, UUID eventId) {
        Event event = eventsById.get(eventId);
        return event != null ? event.getSlug() : null;
    }

    private static EventStatus eventStatusOf(Map<UUID, Event> eventsById, UUID eventId) {
        Event event = eventsById.get(eventId);
        return event != null ? event.getStatus() : null;
    }

    private Map<UUID, LocalDate> eventTodayById(Map<UUID, Event> eventsById, Instant asOf) {
        Map<UUID, LocalDate> eventTodayById = new HashMap<>();
        eventsById.forEach((eventId, event) -> eventTodayById.put(
            eventId, applicationTime.todayForEventIfKnown(event, asOf).orElse(null)));
        return eventTodayById;
    }
}
