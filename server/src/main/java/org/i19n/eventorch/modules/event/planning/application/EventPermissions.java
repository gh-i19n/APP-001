package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPermission;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;

import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

@Component("eventPerms")
@RequiredArgsConstructor
public class EventPermissions {

    private final TenantContext tenantContext;
    private final UserRepository userRepository;
    private final EventTeamMemberRepository teamMemberRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssuePort planningIssueRepository;
    private final ServiceRequirementPort serviceRequirementPort;
    private final WorkItemPort workItemPort;

    /** Checks permission against a direct event ID. */
    public boolean can(UUID eventId, String permission) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;

        if (isOrgAdmin(userId)) return true;

        return teamMemberRepository.findByUserIdAndEventId(userId, eventId)
            .map(m -> roleGrants(m.getEventRole(), EventPermission.valueOf(permission)))
            .orElse(false);
    }

    /** Checks permission when the caller has a slug or UUID string. */
    public boolean canByEventIdOrSlug(String idOrSlug, String permission) {
        try {
            return can(UUID.fromString(idOrSlug), permission);
        } catch (IllegalArgumentException e) {
            return eventRepository
                .findBySlugAndOrganizationId(idOrSlug, tenantContext.getOrganizationId())
                .map(event -> can(event.getId(), permission))
                .orElse(false);
        }
    }

    /** Checks permission via a plan ID — resolves the event ID from the plan. */
    public boolean canByPlan(UUID planId, String permission) {
        return planRepository.findById(planId)
            .map(plan -> plan.getEventId() != null && can(plan.getEventId(), permission))
            .orElse(false);
    }

    /** Checks permission via a service requirement ID — resolves the plan from the service. */
    public boolean canByServiceRequirementId(UUID serviceId, String permission) {
        return serviceRequirementPort.findServiceRequirementById(serviceId)
            .map(sr -> sr.getPlanId() != null && canByPlan(sr.getPlanId(), permission))
            .orElse(false);
    }

    /**
     * A work item may be updated by anyone with EDIT_PLAN, or by its own
     * assignee — completing the work assigned to you must not require
     * plan-editing rights.
     */
    public boolean canUpdateWorkItem(String idOrSlug, UUID workItemId) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        if (canByEventIdOrSlug(idOrSlug, EventPermission.EDIT_PLAN.name())) return true;
        if (!canByEventIdOrSlug(idOrSlug, EventPermission.READ.name())) return false;

        return workItemPort
            .findByIdAndOrganizationId(workItemId, tenantContext.getOrganizationId())
            .map(item -> userId.equals(item.getAssignedTo()))
            .orElse(false);
    }

    public boolean canResolvePlanningIssue(String idOrSlug, UUID issueId) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        if (canByEventIdOrSlug(idOrSlug, EventPermission.EDIT_PLAN.name())) return true;

        UUID eventId;
        try {
            eventId = UUID.fromString(idOrSlug);
        } catch (IllegalArgumentException exception) {
            eventId = eventRepository
                .findBySlugAndOrganizationId(idOrSlug, tenantContext.getOrganizationId())
                .map(event -> event.getId())
                .orElse(null);
        }
        if (eventId == null || !can(eventId, EventPermission.COMMENT.name())) return false;

        UUID resolvedEventId = eventId;
        return planningIssueRepository.findIssueById(issueId)
            .map(issue ->
                issue.getEventId().equals(resolvedEventId)
                    && userId.equals(issue.getAssignedTo())
            )
            .orElse(false);
    }

    private boolean isOrgAdmin(UUID userId) {
        return userRepository.findByIdAndOrganizationId(userId, tenantContext.getOrganizationId())
            .map(u -> "ORG_ADMIN".equals(u.getRole()))
            .orElse(false);
    }

    private static boolean roleGrants(EventRole role, EventPermission permission) {
        return permissionsFor(role).contains(permission);
    }

    private static Set<EventPermission> permissionsFor(EventRole role) {
        return switch (role) {
            case LEAD_PLANNER -> EnumSet.of(
                EventPermission.APPROVE_PLAN,
                EventPermission.MANAGE_TEAM,
                EventPermission.EDIT_PLAN,
                EventPermission.POST_TO_FEED,
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case WORKSTREAM_LEAD -> EnumSet.of(
                EventPermission.EDIT_PLAN,
                EventPermission.POST_TO_FEED,
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case SERVICE_OWNER -> EnumSet.of(
                EventPermission.EDIT_PLAN,
                EventPermission.POST_TO_FEED,
                EventPermission.COMMENT,
                EventPermission.READ
            );
            case COLLABORATOR -> EnumSet.of(
                EventPermission.COMMENT,
                EventPermission.READ
            );
        };
    }
}
