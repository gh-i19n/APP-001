package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningIssuePort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPermission;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ConceptInternalReviewRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Component;

import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

@Component("eventPerms")
@RequiredArgsConstructor
public class EventPermissions {

    private final TenantContext tenantContext;
    private final MembershipService membershipService;
    private final EventTeamMemberRepository teamMemberRepository;
    private final CorporateEventPlanRepository planRepository;
    private final EventRepository eventRepository;
    private final PlanningIssuePort planningIssueRepository;
    private final ServiceRequirementPort serviceRequirementPort;
    private final WorkItemPort workItemPort;
    private final ConceptInternalReviewRepository conceptInternalReviewRepository;

    /** Checks permission against a direct event ID. */
    public boolean can(UUID eventId, String permission) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;

        UUID organizationId = tenantContext.getOrganizationId();
        // Tenancy isolation: without an ACTIVE membership in the token's org,
        // nothing is granted — a leftover event team row must never outlive a
        // revoked org membership.
        if (!membershipService.isMember(userId, organizationId)) return false;

        if (membershipService.hasClaim(userId, organizationId, OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) {
            return true;
        }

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

    /**
     * A concept review may be decided by its assigned reviewer, or by anyone
     * holding EDIT_PLAN (e.g. an org admin standing in).
     */
    public boolean canDecideConceptReview(UUID reviewId) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) return false;
        return conceptInternalReviewRepository.findById(reviewId)
            .map(review -> userId.equals(review.getReviewerId()) || can(review.getEventId(), EventPermission.EDIT_PLAN.name()))
            .orElse(false);
    }

    /** The caller's event role, or null when they hold no team row (e.g. an org admin). */
    public EventRole roleOf(UUID eventId, UUID userId) {
        if (userId == null) return null;
        return teamMemberRepository.findByUserIdAndEventId(userId, eventId)
            .map(EventTeamMember::getEventRole)
            .orElse(null);
    }

    /**
     * The caller's effective event permissions — for the frontend to gate UI.
     * events.manage_all (org admins) yields every permission even without a
     * team row; a non-member of the org yields none.
     */
    public Set<EventPermission> permissionsOf(UUID eventId, UUID userId) {
        if (userId == null) return Set.of();
        UUID organizationId = tenantContext.getOrganizationId();
        if (!membershipService.isMember(userId, organizationId)) return Set.of();
        if (membershipService.hasClaim(userId, organizationId, OrgClaims.OrgClaim.EVENTS_MANAGE_ALL)) {
            return EnumSet.allOf(EventPermission.class);
        }
        EventRole role = roleOf(eventId, userId);
        return role == null ? Set.of() : permissionsFor(role);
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
