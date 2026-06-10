package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventPermission;
import org.i19n.eventorch.modules.event.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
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
