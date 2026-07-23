package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CorporatePlanGenerationStore;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

/**
 * Owns planner changes to internal responsibilities beneath a workstream.
 *
 * Responsibilities use the lifecycle-wide WorkItem aggregate, but this use
 * case protects their workstream parent, assignment semantics, and provenance.
 */
@Service
@RequiredArgsConstructor
public class WorkstreamResponsibilityService {

    private static final String CONTEXT_TYPE = "WORKSTREAM_RESPONSIBILITY";
    private static final Set<String> PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
    private static final Set<String> STATUSES = Set.of("OPEN", "IN_PROGRESS", "BLOCKED", "DONE");

    private final CorporatePlanGenerationStore generationStore;
    private final WorkItemPort workItemPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;

    /** Creates a planner-authored responsibility, optionally assigned at creation. */
    @Transactional
    public WorkItem create(CreateCommand command) {
        ResponsibilityContext context = loadContext(
                command.organizationId(),
                command.planId(),
                command.workstreamId());
        UUID assignedUserId = resolveAssignedUser(context.event(), command.assignedTeamMemberId());
        String normalizedTitle = requiredTitle(command.title());
        WorkItem saved = collaborationService.synchronizeWorkItem(
                new EventCollaborationService.WorkItemProjection(
                        command.organizationId(),
                        context.event().getId(),
                        CONTEXT_TYPE,
                        UUID.randomUUID(),
                        "WORKSTREAM",
                        context.workstream().getId(),
                        "RESPONSIBILITY",
                        "COORDINATION",
                        normalizedTitle,
                        clean(command.description()),
                        "OPEN",
                        normalize(command.priority(), PRIORITIES, "MEDIUM"),
                        assignedUserId,
                        command.actorId(),
                        null,
                        null,
                        "PLANNER_ADDED",
                        cleanOrFallback(
                                command.suggestedOwnerRole(),
                                context.workstream().getOwnerRole())));
        recordChange(
                context.event(),
                command.actorId(),
                saved,
                "RESPONSIBILITY_CREATED",
                "Responsibility created");
        notifyAssignment(context.event(), command.actorId(), saved, null);
        return saved;
    }

    /** Updates responsibility content, status, and named assignment in one transaction. */
    @Transactional
    public WorkItem update(UpdateCommand command) {
        ResponsibilityContext context = loadContext(
                command.organizationId(),
                command.planId(),
                command.workstreamId());
        WorkItem item = loadResponsibility(
                command.organizationId(),
                context,
                command.responsibilityId());
        if (command.expectedVersion() != null
                && item.getVersion() != command.expectedVersion()) {
            throw new OptimisticLockingFailureException(
                    "This responsibility changed while you were editing it. Review the latest version and retry.");
        }

        UUID previousAssignee = item.getAssignedTo();
        if (command.title() != null) item.setTitle(requiredTitle(command.title()));
        if (command.description() != null) item.setDescription(clean(command.description()));
        if (command.suggestedOwnerRole() != null) {
            item.setSuggestedOwnerRole(clean(command.suggestedOwnerRole()));
        }
        if (command.priority() != null) {
            item.setPriority(normalize(command.priority(), PRIORITIES, item.getPriority()));
        }
        if (command.status() != null) {
            item.setStatus(normalize(command.status(), STATUSES, item.getStatus()));
            item.setCompletedAt("DONE".equals(item.getStatus()) ? Instant.now() : null);
        }
        if (Boolean.TRUE.equals(command.clearAssignedTeamMember())) {
            item.setAssignedTo(null);
        } else if (command.assignedTeamMemberId() != null) {
            item.setAssignedTo(resolveAssignedUser(
                    context.event(),
                    command.assignedTeamMemberId()));
        }

        WorkItem saved = workItemPort.saveWorkItem(item);
        recordChange(
                context.event(),
                command.actorId(),
                saved,
                "RESPONSIBILITY_UPDATED",
                "Responsibility updated");
        notifyAssignment(context.event(), command.actorId(), saved, previousAssignee);
        return saved;
    }

    /** Removes one responsibility without deleting its parent workstream. */
    @Transactional
    public void delete(DeleteCommand command) {
        ResponsibilityContext context = loadContext(
                command.organizationId(),
                command.planId(),
                command.workstreamId());
        WorkItem item = loadResponsibility(
                command.organizationId(),
                context,
                command.responsibilityId());
        workItemPort.deleteWorkItem(item);
        recordChange(
                context.event(),
                command.actorId(),
                item,
                "RESPONSIBILITY_REMOVED",
                "Responsibility removed");
    }

    /** Loads and validates the plan, event, and workstream touched by the command. */
    private ResponsibilityContext loadContext(
            UUID organizationId,
            UUID planId,
            UUID workstreamId) {
        CorporateEventPlan plan = generationStore.findPlanById(planId)
                .orElseThrow(() -> new NoSuchElementException("Plan not found."));
        if (plan.getStatus() == EventPlanStatus.PLANNING_APPROVED) {
            throw new IllegalStateException("Approved plans cannot be edited.");
        }
        Workstream workstream = generationStore.findWorkstreamById(workstreamId)
                .orElseThrow(() -> new NoSuchElementException("Workstream not found."));
        if (!planId.equals(workstream.getPlanId()) || workstream.isArchived()) {
            throw new IllegalArgumentException("Workstream does not belong to the active plan.");
        }
        Event event = generationStore.findEventById(plan.getEventId())
                .orElseThrow(() -> new NoSuchElementException("Event not found."));
        if (!organizationId.equals(event.getOrganizationId())) {
            throw new IllegalArgumentException("Plan does not belong to the active organization.");
        }
        return new ResponsibilityContext(event, workstream);
    }

    /** Loads only a responsibility whose parent is the requested workstream. */
    private WorkItem loadResponsibility(
            UUID organizationId,
            ResponsibilityContext context,
            UUID responsibilityId) {
        WorkItem item = workItemPort.findByIdAndOrganizationId(responsibilityId, organizationId)
                .orElseThrow(() -> new NoSuchElementException("Responsibility not found."));
        if (!context.event().getId().equals(item.getEventId())
                || !CONTEXT_TYPE.equals(item.getContextType())
                || !context.workstream().getId().equals(item.getParentContextId())) {
            throw new IllegalArgumentException("Responsibility does not belong to this workstream.");
        }
        return item;
    }

    /** Converts a selected event-team member into the user id used by My Work. */
    private UUID resolveAssignedUser(Event event, UUID teamMemberId) {
        if (teamMemberId == null) return null;
        EventTeamMember member = teamMemberPort.findTeamMemberByIdAndEventId(teamMemberId, event.getId())
                .orElseThrow(() -> new IllegalArgumentException("Selected assignee is not on this event team."));
        if (member.getLayer() != TeamMemberLayer.PLANNING) {
            throw new IllegalArgumentException(
                    "Internal responsibilities can only be assigned to the planning team.");
        }
        if (member.getUserId() == null) {
            throw new IllegalArgumentException("Selected assignee does not have an Eventorch account.");
        }
        return member.getUserId();
    }

    /** Emits event activity using the responsibility's stable context identity. */
    private void recordChange(
            Event event,
            UUID actorId,
            WorkItem item,
            String activityType,
            String verb) {
        collaborationService.trackActivity(
                event.getOrganizationId(),
                event.getId(),
                activityType,
                CONTEXT_TYPE,
                item.getContextId(),
                actorId,
                verb + ": " + item.getTitle(),
                null);
    }

    /** Notifies a newly assigned user while leaving unassigned work event-level. */
    private void notifyAssignment(Event event, UUID actorId, WorkItem item, UUID previousAssignee) {
        if (item.getAssignedTo() == null || item.getAssignedTo().equals(previousAssignee)) return;
        collaborationService.notifyUser(
                event,
                item.getAssignedTo(),
                actorId,
                "WORK_ITEM_ASSIGNED",
                "Responsibility assigned to you",
                item.getTitle(),
                CONTEXT_TYPE,
                item.getContextId());
    }

    /** Requires a non-empty title and normalizes surrounding whitespace. */
    private String requiredTitle(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("A responsibility title is required.");
        }
        return value.trim();
    }

    /** Normalizes a controlled choice while preserving the current fallback. */
    private String normalize(String value, Set<String> allowed, String fallback) {
        if (value == null || value.isBlank()) return fallback;
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        return allowed.contains(normalized) ? normalized : fallback;
    }

    /** Converts blank optional text to null. */
    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Uses the workstream owner role when the planner leaves the suggestion blank. */
    private String cleanOrFallback(String value, String fallback) {
        String cleaned = clean(value);
        return cleaned != null ? cleaned : fallback;
    }

    /** Holds already-validated aggregates for one responsibility command. */
    private record ResponsibilityContext(
            Event event,
            Workstream workstream) {}

    /** Carries one create command across the HTTP/application boundary. */
    public record CreateCommand(
            UUID organizationId,
            UUID actorId,
            UUID planId,
            UUID workstreamId,
            String title,
            String description,
            String suggestedOwnerRole,
            String priority,
            UUID assignedTeamMemberId) {}

    /** Carries one edit/assignment command across the application boundary. */
    public record UpdateCommand(
            UUID organizationId,
            UUID actorId,
            UUID planId,
            UUID workstreamId,
            UUID responsibilityId,
            Long expectedVersion,
            String title,
            String description,
            String suggestedOwnerRole,
            String priority,
            String status,
            UUID assignedTeamMemberId,
            Boolean clearAssignedTeamMember) {}

    /** Carries one responsibility removal command. */
    public record DeleteCommand(
            UUID organizationId,
            UUID actorId,
            UUID planId,
            UUID workstreamId,
            UUID responsibilityId) {}
}
