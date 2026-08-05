package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.planning.EventFieldAutoResolveService;
import org.i19n.eventorch.modules.event.planning.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.intake.application.ApplyBriefUnderstandingEditService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventDeletionAuditRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventServiceMembershipTest {

    @Mock private EventRepository eventRepository;
    @Mock private EventLifecycleStateMachine eventLifecycleStateMachine;
    @Mock private TenantContext tenantContext;
    @Mock private CorporateEventPlanRepository corporateEventPlanRepository;
    @Mock private EventFieldAutoResolveService fieldAutoResolveService;
    @Mock private ApplyBriefUnderstandingEditService briefUnderstandingEditService;
    @Mock private EventCollaborationService collaborationService;
    @Mock private BudgetService budgetService;
    @Mock private EventTeamMemberRepository teamMemberRepository;
    @Mock private UserRepository userRepository;
    @Mock private MembershipService membershipService;
    @Mock private EventDeletionAuditRepository eventDeletionAuditRepository;

    /** Builds the service with isolated collaborators for membership-scoping tests. */
    private EventService newService() {
        return new EventService(
            eventRepository, eventLifecycleStateMachine, tenantContext,
            corporateEventPlanRepository, fieldAutoResolveService,
            briefUnderstandingEditService, collaborationService, budgetService,
            teamMemberRepository, userRepository, membershipService,
            eventDeletionAuditRepository);
    }

    @SuppressWarnings("unchecked")
    @Test
    void eventsViewAllClaimSeesAllEventsWithoutMembershipRestriction() {
        EventService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(adminId);
        when(membershipService.hasClaim(adminId, orgId, OrgClaims.OrgClaim.EVENTS_VIEW_ALL))
            .thenReturn(true);
        when(eventRepository.findAll(any(Specification.class), any(Pageable.class)))
            .thenReturn(new PageImpl<>(List.of(new Event())));

        PaginatedResponse<Event> result = service.findAllEvents(0, 20, null, null, null);

        assertThat(result.content()).hasSize(1);
        // Admins are never scoped to team membership.
        verify(teamMemberRepository, never()).findByUserId(any());
    }

    @SuppressWarnings("unchecked")
    @Test
    void nonAdminIsScopedToTeamMembershipEvents() {
        EventService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        EventTeamMember member = new EventTeamMember();
        member.setUserId(userId);
        member.setEventId(UUID.randomUUID());

        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(userId);
        when(membershipService.hasClaim(userId, orgId, OrgClaims.OrgClaim.EVENTS_VIEW_ALL))
            .thenReturn(false);
        when(teamMemberRepository.findByUserId(userId)).thenReturn(List.of(member));
        when(eventRepository.findAll(any(Specification.class), any(Pageable.class)))
            .thenReturn(new PageImpl<>(List.of(new Event())));

        PaginatedResponse<Event> result = service.findAllEvents(0, 20, null, null, null);

        assertThat(result.content()).hasSize(1);
        verify(teamMemberRepository).findByUserId(userId);
        verify(eventRepository).findAll(any(Specification.class), any(Pageable.class));
    }

    @SuppressWarnings("unchecked")
    @Test
    void nonAdminWithNoMembershipsSeesNothingAndSkipsQuery() {
        EventService service = newService();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(tenantContext.getUserId()).thenReturn(userId);
        when(membershipService.hasClaim(eq(userId), eq(orgId), any())).thenReturn(false);
        when(teamMemberRepository.findByUserId(userId)).thenReturn(List.of());

        PaginatedResponse<Event> result = service.findAllEvents(0, 20, null, null, null);

        assertThat(result.content()).isEmpty();
        // A member with no events must never trigger an unrestricted query.
        verify(eventRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    void clientApprovedEventBaselineCannotBeEditedUntilConceptIsReopened() {
        EventService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        Event event = new Event();
        event.setId(eventId);
        event.setOrganizationId(orgId);
        event.setConceptLockedAt(Instant.now());
        when(tenantContext.getOrganizationId()).thenReturn(orgId);
        when(eventRepository.findByIdAndOrganizationId(eventId, orgId))
            .thenReturn(Optional.of(event));

        UpdateEventCommand command = new UpdateEventCommand(
            "Changed after approval", null, null, null, null, null,
            null, null, null, null, null, null, null, null, null);

        assertThatThrownBy(() -> service.updateEvent(eventId, command))
            .isInstanceOf(RuntimeException.class)
            .hasMessageContaining("client-approved and locked");
        verify(eventRepository, never()).save(any());
    }
}
