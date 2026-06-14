package org.i19n.eventorch.modules.event.planning.application.collaboration;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderAcceptedEvent;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderDeclinedEvent;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderInvitationSentEvent;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Optional;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class ProviderInvitationCollaborationListener {

    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final ProviderCatalogPort providerCatalogPort;
    private final ProviderAssignmentPort assignmentPort;
    private final EventCollaborationService collaborationService;

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onInvitationSent(ProviderInvitationSentEvent event) {
        resolveContext(event.serviceRequirementId()).ifPresent(context -> {
            String providerName = providerName(
                context.event().getOrganizationId(),
                event.providerId()
            );
            collaborationService.trackActivity(
                context.event().getOrganizationId(),
                context.event().getId(),
                "PROVIDER_INVITATION_SENT",
                EventCollaborationService.PROVIDER_INVITATION,
                event.invitationId(),
                null,
                providerName + " invited for " + context.service().getServiceName(),
                null
            );
        });
    }

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onInvitationAccepted(ProviderAcceptedEvent event) {
        resolveContext(event.serviceRequirementId()).ifPresent(context -> {
            assignmentPort.findByInvitationId(event.invitationId()).ifPresent(assignment -> {
                assignment.setStatus("ACCEPTED");
                assignmentPort.saveAssignment(assignment);
            });
            String providerName = providerName(
                context.event().getOrganizationId(),
                event.providerId()
            );
            collaborationService.trackActivity(
                context.event().getOrganizationId(),
                context.event().getId(),
                "PROVIDER_INVITATION_ACCEPTED",
                EventCollaborationService.PROVIDER_INVITATION,
                event.invitationId(),
                null,
                providerName + " accepted the invitation for " + context.service().getServiceName(),
                null
            );
            notifyOwner(
                context,
                "VENDOR_RESPONSE_ACCEPTED",
                "Vendor accepted invitation",
                providerName + " accepted " + context.service().getServiceName()
            );
        });
    }

    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onInvitationDeclined(ProviderDeclinedEvent event) {
        resolveContext(event.serviceRequirementId()).ifPresent(context -> {
            assignmentPort.findByInvitationId(event.invitationId()).ifPresent(assignment -> {
                assignment.setStatus("DECLINED");
                assignmentPort.saveAssignment(assignment);
            });
            String providerName = providerName(
                context.event().getOrganizationId(),
                event.providerId()
            );
            collaborationService.trackActivity(
                context.event().getOrganizationId(),
                context.event().getId(),
                "PROVIDER_INVITATION_DECLINED",
                EventCollaborationService.PROVIDER_INVITATION,
                event.invitationId(),
                null,
                providerName + " declined the invitation for " + context.service().getServiceName(),
                null
            );
            notifyOwner(
                context,
                "VENDOR_RESPONSE_DECLINED",
                "Vendor declined invitation",
                providerName + " declined " + context.service().getServiceName()
            );
        });
    }

    private Optional<CollaborationContext> resolveContext(UUID serviceRequirementId) {
        if (serviceRequirementId == null) {
            return Optional.empty();
        }
        return serviceRequirementPort.findServiceRequirementById(serviceRequirementId)
            .flatMap(service -> planPort.findCorporateEventPlanById(service.getPlanId())
                .flatMap(plan -> eventPort.findEventById(plan.getEventId())
                    .map(event -> new CollaborationContext(event, service))));
    }

    private String providerName(UUID organizationId, UUID providerId) {
        return providerCatalogPort.findProviderByIdAndOrganizationId(providerId, organizationId)
            .map(Provider::getName)
            .orElse("Vendor");
    }

    private void notifyOwner(
        CollaborationContext context,
        String notificationType,
        String title,
        String body
    ) {
        UUID teamMemberId = context.service().getAssignedTeamMemberId();
        if (teamMemberId == null) {
            return;
        }
        EventTeamMember owner = teamMemberPort
            .findTeamMemberByIdAndEventId(teamMemberId, context.event().getId())
            .orElse(null);
        if (owner == null || owner.getUserId() == null) {
            return;
        }
        collaborationService.notifyUser(
            context.event(),
            owner.getUserId(),
            null,
            notificationType,
            title,
            body,
            EventCollaborationService.PROVIDER_INVITATION,
            context.service().getId()
        );
    }

    private record CollaborationContext(Event event, ServiceRequirement service) {}
}
