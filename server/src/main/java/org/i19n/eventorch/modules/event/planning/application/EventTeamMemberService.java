package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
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

    @Transactional(readOnly = true)
    public List<EventTeamMember> listForEvent(UUID eventId) {
        assertEventAccess(eventId);
        return teamMemberRepository.findByEventIdOrderByCreatedAtAsc(eventId);
    }

    @Transactional
    public EventTeamMember add(UUID eventId, String name, String email, String role,
                               OrgType orgType, TeamMemberLayer layer, UUID userId, EventRole eventRole) {
        assertEventAccess(eventId);
        EventTeamMember member = new EventTeamMember();
        member.setId(UUID.randomUUID());
        member.setEventId(eventId);
        member.setUserId(userId);
        member.setName(name);
        member.setEmail(email);
        member.setRole(role);
        member.setOrgType(orgType != null ? orgType : OrgType.INTERNAL);
        member.setLayer(layer != null ? layer : TeamMemberLayer.PLANNING);
        member.setEventRole(eventRole != null ? eventRole : EventRole.COLLABORATOR);
        return teamMemberRepository.save(member);
    }

    @Transactional
    public EventTeamMember update(UUID eventId, UUID memberId, String name, String email,
                                  String role, OrgType orgType, TeamMemberLayer layer, UUID userId, EventRole eventRole) {
        EventTeamMember member = teamMemberRepository.findByIdAndEventId(memberId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Team member not found: " + memberId));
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
        teamMemberRepository.deleteByIdAndEventId(memberId, eventId);
    }

    private void assertEventAccess(UUID eventId) {
        eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }
}
