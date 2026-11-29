package org.i19n.eventorch.modules.invitation.application;

import org.i19n.eventorch.modules.event.planning.application.ApprovalService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BigIdeaReviewTokenPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAccessStatus;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClientPortalServiceTest {

    @Mock
    private ExternalPortalAccessService portalAccessService;
    @Mock
    private ApprovalService approvalService;
    @Mock
    private EventCollaborationPort eventPort;
    @Mock
    private CorporateEventPlanPort planPort;
    @Mock
    private BigIdeaReviewTokenPort reviewTokenPort;
    @Mock
    private EventCollaborationService collaborationService;

    private ClientPortalService newService() {
        return new ClientPortalService(
            portalAccessService,
            approvalService,
            eventPort,
            planPort,
            reviewTokenPort,
            collaborationService, null
        );
    }

    private ExternalPortalAccess access(UUID eventId, Instant activatedAt) {
        ExternalPortalAccess access = new ExternalPortalAccess();
        access.setId(UUID.randomUUID());
        access.setEventId(eventId);
        access.setAccessStatus(activatedAt == null ? PortalAccessStatus.INVITED : PortalAccessStatus.ACTIVE);
        access.setDisplayName("Jane Client");
        access.setActivatedAt(activatedAt);
        return access;
    }

    @Test
    void firstActivationNotifiesLeadPlanner() {
        ClientPortalService service = newService();
        UUID eventId = UUID.randomUUID();
        UUID leadPlannerId = UUID.randomUUID();
        String token = "token-first";

        ExternalPortalAccess beforeActivation = access(eventId, null);
        ExternalPortalAccess afterActivation = access(eventId, Instant.now());
        afterActivation.setId(beforeActivation.getId());

        Event event = new Event();
        event.setId(eventId);
        event.setLeadPlannerId(leadPlannerId);
        event.setName("Launch Summit");

        when(portalAccessService.loadByToken(token, PortalAudience.CLIENT)).thenReturn(beforeActivation);
        when(portalAccessService.activate(token, PortalAudience.CLIENT)).thenReturn(afterActivation);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(event));
        when(approvalService.listByRecipientContact(null)).thenReturn(List.of());

        service.getPortal(token);

        verify(collaborationService).notifyUser(
            eq(event),
            eq(leadPlannerId),
            isNull(),
            eq("CLIENT_PORTAL_ACTIVATED"),
            eq("Client portal opened"),
            eq("Jane Client opened the client portal."),
            eq("CLIENT_PORTAL_ACCESS"),
            eq(afterActivation.getId())
        );
    }

    @Test
    void repeatVisitDoesNotNotifyAgain() {
        ClientPortalService service = newService();
        UUID eventId = UUID.randomUUID();
        String token = "token-repeat";

        ExternalPortalAccess alreadyActive = access(eventId, Instant.now().minusSeconds(3600));

        when(portalAccessService.loadByToken(token, PortalAudience.CLIENT)).thenReturn(alreadyActive);
        when(portalAccessService.activate(token, PortalAudience.CLIENT)).thenReturn(alreadyActive);
        when(eventPort.findEventById(eventId)).thenReturn(Optional.of(new Event()));
        when(approvalService.listByRecipientContact(null)).thenReturn(List.of());

        service.getPortal(token);

        verifyNoInteractions(collaborationService);
    }
}
