package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberEmailPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventTeamMemberService {

    private final EventTeamMemberRepository teamMemberRepository;
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;
    private final MembershipService membershipService;
    private final EventCollaborationService collaborationService;
    private final EventTeamMemberEmailPort emailService;

    @Transactional(readOnly = true)
    public List<EventTeamMember> listForEvent(UUID eventId) {
        assertEventAccess(eventId);
        return teamMemberRepository.findByEventIdOrderByCreatedAtAsc(eventId);
    }

    @Transactional
    public EventTeamMember add(UUID eventId, String name, String email, String role,
                               OrgType orgType, TeamMemberLayer layer, UUID userId, EventRole eventRole) {
        Event event = requireEventAccessForUpdate(eventId);
        rejectRetiredRole(eventRole);
        if (userId == null) {
            throw new IllegalArgumentException(
                "An existing organization member account is required. Use the invitation flow for new planners."
            );
        }
        if (!membershipService.isMember(userId, event.getOrganizationId())) {
            throw new IllegalArgumentException("The selected planner is not an active member of this organization.");
        }

        EventTeamMember member = existingMember(eventId, userId, email);
        EventRole nextRole = eventRole != null ? eventRole
            : member.getId() == null ? EventRole.COLLABORATOR : member.getEventRole();
        ensureLeadPlannerRemains(eventId, member, nextRole);
        boolean isNew = member.getId() == null;
        boolean wasUnlinked = !isNew && member.getUserId() == null;
        if (isNew) {
            member.setId(UUID.randomUUID());
            member.setEventId(eventId);
        }
        member.setUserId(userId);
        member.setName(name);
        member.setEmail(email);
        member.setRole(role);
        member.setOrgType(orgType != null ? orgType : OrgType.INTERNAL);
        member.setLayer(layer != null ? layer : TeamMemberLayer.PLANNING);
        member.setEventRole(nextRole);
        EventTeamMember saved = teamMemberRepository.save(member);
        if (isNew) {
            notifyAddedToEvent(event, saved);
            emailService.sendAddedToEventEmail(saved.getEmail(), event, saved.getEventRole().name(), tenantContext.getUserId());
        } else if (wasUnlinked && saved.getUserId() != null) {
            notifyLinkedToEvent(event, saved);
            emailService.sendAddedToEventEmail(saved.getEmail(), event, saved.getEventRole().name(), tenantContext.getUserId());
        }
        return saved;
    }

    @Transactional
    public EventTeamMember update(UUID eventId, UUID memberId, String name, String email,
                                  String role, OrgType orgType, TeamMemberLayer layer, UUID userId, EventRole eventRole) {
        Event event = requireEventAccessForUpdate(eventId);
        rejectRetiredRole(eventRole);
        EventTeamMember member = teamMemberRepository.findByIdAndEventId(memberId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Team member not found: " + memberId));
        if (userId != null && !membershipService.isMember(userId, event.getOrganizationId())) {
            throw new IllegalArgumentException("The selected planner is not an active member of this organization.");
        }
        ensureLeadPlannerRemains(eventId, member, eventRole != null ? eventRole : member.getEventRole());
        if (name != null) member.setName(name);
        if (email != null) member.setEmail(email);
        if (role != null) member.setRole(role);
        if (orgType != null) member.setOrgType(orgType);
        if (layer != null) member.setLayer(layer);
        if (userId != null) member.setUserId(userId);
        if (eventRole != null) member.setEventRole(eventRole);
        return teamMemberRepository.save(member);
    }

    @Transactional
    public void remove(UUID eventId, UUID memberId) {
        Event event = requireEventAccessForUpdate(eventId);
        EventTeamMember member = teamMemberRepository.findByIdAndEventId(memberId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Team member not found: " + memberId));
        ensureLeadPlannerRemains(eventId, member, null);
        teamMemberRepository.deleteByIdAndEventId(memberId, eventId);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "TEAM_MEMBER_REMOVED",
            "EVENT_TEAM_MEMBER",
            member.getId(),
            tenantContext.getUserId(),
            member.getName() + " removed from the event team",
            null
        );
        collaborationService.notifyUser(
            event,
            member.getUserId(),
            tenantContext.getUserId(),
            "EVENT_TEAM_MEMBER_REMOVED",
            "You were removed from an event",
            event.getName(),
            "EVENT_TEAM_MEMBER",
            member.getId()
        );
        emailService.sendRemovedFromEventEmail(member.getEmail(), event, tenantContext.getUserId());
    }

    private void assertEventAccess(UUID eventId) {
        requireEventAccess(eventId);
    }

    private Event requireEventAccess(UUID eventId) {
        return eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }

    /** Serializes team changes so two concurrent removals cannot leave no Lead Planner. */
    private Event requireEventAccessForUpdate(UUID eventId) {
        Event event = eventRepository.findByIdForUpdate(eventId)
            .orElseThrow(() -> new EventNotFoundException(eventId));
        if (!event.getOrganizationId().equals(tenantContext.getOrganizationId())) {
            throw new EventNotFoundException(eventId);
        }
        return event;
    }

    private EventTeamMember existingMember(UUID eventId, UUID userId, String email) {
        var byUser = teamMemberRepository.findByUserIdAndEventId(userId, eventId);
        if (byUser.isPresent()) {
            return byUser.get();
        }
        if (email != null && !email.isBlank()) {
            var byEmail = teamMemberRepository
                .findFirstByEventIdAndEmailIgnoreCaseAndUserIdIsNull(eventId, email.trim());
            if (byEmail.isPresent()) {
                return byEmail.get();
            }
        }
        return new EventTeamMember();
    }

    private void rejectRetiredRole(EventRole eventRole) {
        if (eventRole == EventRole.DELIVERY_LEAD) {
            throw new IllegalArgumentException(
                "Delivery Lead is retired. Assign a scoped package or service role, or create a custom event role."
            );
        }
    }

    /** An event must always have someone who can approve its plan and manage its team. */
    private void ensureLeadPlannerRemains(UUID eventId, EventTeamMember member, EventRole nextRole) {
        if (member.getEventRole() != EventRole.LEAD_PLANNER || nextRole == EventRole.LEAD_PLANNER) return;
        boolean anotherLead = teamMemberRepository.findByEventIdOrderByCreatedAtAsc(eventId)
            .stream()
            .filter(other -> !other.getId().equals(member.getId()))
            .filter(other -> other.getEventRole() == EventRole.LEAD_PLANNER)
            .anyMatch(other -> other.getUserId() != null
                && membershipService.isMember(other.getUserId(), tenantContext.getOrganizationId()));
        if (!anotherLead) {
            throw new IllegalArgumentException("Assign another active Lead Planner before removing this one.");
        }
    }

    private void notifyAddedToEvent(Event event, EventTeamMember member) {
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "TEAM_MEMBER_ADDED",
            "EVENT_TEAM_MEMBER",
            member.getId(),
            tenantContext.getUserId(),
            member.getName() + " added to the event team",
            null
        );
        collaborationService.notifyUser(
            event,
            member.getUserId(),
            tenantContext.getUserId(),
            "EVENT_TEAM_MEMBER_ADDED",
            "You've been added to an event",
            event.getName(),
            "EVENT_TEAM_MEMBER",
            member.getId()
        );
    }

    private void notifyLinkedToEvent(Event event, EventTeamMember member) {
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "TEAM_MEMBER_LINKED",
            "EVENT_TEAM_MEMBER",
            member.getId(),
            tenantContext.getUserId(),
            member.getName() + " linked to their planner account",
            null
        );
        collaborationService.notifyUser(
            event,
            member.getUserId(),
            tenantContext.getUserId(),
            "EVENT_TEAM_MEMBER_ADDED",
            "You've been added to an event",
            event.getName(),
            "EVENT_TEAM_MEMBER",
            member.getId()
        );
    }

}
