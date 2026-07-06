package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProposalPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProposalStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.enums.PortalAudience;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderAcceptedEvent;
import org.i19n.eventorch.modules.invitation.domain.event.ProviderDeclinedEvent;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class VendorPortalService {

    private final ExternalPortalAccessService portalAccessService;
    private final org.i19n.eventorch.modules.invitation.application.port.ProviderInvitationPort invitationPort;
    private final ProposalPort proposalPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final InvitationStatusStateMachine invitationStateMachine;
    private final ApplicationEventPublisher events;
    private final EventCollaborationService collaborationService;

    public record VendorPortalQuote(
        UUID proposalId,
        String title,
        BigDecimal amount,
        String currency,
        String scope,
        String status,
        Instant submittedAt,
        Instant reviewedAt,
        String reviewNotes
    ) {}

    public record VendorPortalRequest(
        UUID invitationId,
        UUID serviceId,
        String serviceName,
        String serviceCategory,
        String serviceDescription,
        String invitationStatus,
        Instant invitedAt,
        Instant respondedAt,
        Instant expiresAt,
        VendorPortalQuote quote
    ) {}

    public record VendorPortalView(
        UUID accessId,
        String accessStatus,
        UUID eventId,
        String eventName,
        java.time.LocalDate eventDate,
        String vendorName,
        List<VendorPortalRequest> requests
    ) {}

    public record SubmitQuoteCommand(
        String title,
        BigDecimal proposedAmount,
        String currency,
        String proposedScope,
        String terms
    ) {}

    @Transactional
    public VendorPortalView getPortal(String token) {
        ExternalPortalAccess access = portalAccessService.activate(token, PortalAudience.VENDOR);
        Event event = eventPort.findEventById(access.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found for vendor portal"));
        List<ProviderInvitation> invitations = invitationPort.findByProviderIdOrderBySentAtDesc(access.getProviderId())
            .stream()
            .filter(invitation -> belongsToEvent(invitation, access.getEventId()))
            .sorted(Comparator.comparing(ProviderInvitation::getSentAt).reversed())
            .toList();
        Map<UUID, Proposal> proposalsByInvitation = latestProposalsByInvitation(access.getProviderId());
        List<VendorPortalRequest> requests = invitations.stream()
            .map(invitation -> toRequest(invitation, proposalsByInvitation.get(invitation.getId())))
            .toList();
        return new VendorPortalView(
            access.getId(),
            access.getAccessStatus().name(),
            event.getId(),
            event.getName(),
            event.getStartDate(),
            access.getDisplayName(),
            requests
        );
    }

    @Transactional
    public void submitQuote(String token, UUID invitationId, SubmitQuoteCommand command) {
        ExternalPortalAccess access = portalAccessService.touch(token, PortalAudience.VENDOR);
        ProviderInvitation invitation = loadInvitation(invitationId, access);
        if (proposalPort.findByInvitationId(invitationId).isPresent()) {
            throw new IllegalStateException("A quote has already been submitted for this request");
        }
        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new IllegalStateException("Only pending requests can receive a quote");
        }
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(invitation.getServiceRequirementId())
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found"));
        invitation.respond(InvitationStatus.ACCEPTED, invitationStateMachine, Instant.now());
        invitationPort.saveInvitation(invitation);

        Proposal proposal = new Proposal();
        proposal.setServiceRequirementId(service.getId());
        proposal.setProviderId(invitation.getProviderId());
        proposal.setInvitationId(invitation.getId());
        proposal.setTitle(command.title());
        proposal.setProposedAmount(command.proposedAmount());
        proposal.setCurrency(command.currency() == null || command.currency().isBlank() ? "GBP" : command.currency());
        proposal.setProposedScope(command.proposedScope());
        proposal.setTerms(command.terms());
        proposal.setStatus(ProposalStatus.SUBMITTED);
        proposal.setSubmittedAt(Instant.now());
        Proposal saved = proposalPort.saveProposal(proposal);

        UUID eventId = eventIdFor(service);
        events.publishEvent(new ProviderAcceptedEvent(
            invitation.getServiceRequirementId(),
            invitation.getProviderId(),
            invitation.getId()
        ));
        collaborationService.trackActivity(
            access.getOrganizationId(),
            eventId,
            "PROPOSAL_SUBMITTED",
            EventCollaborationService.PROPOSAL,
            saved.getId(),
            null,
            access.getDisplayName() + " submitted a quote for " + service.getServiceName(),
            null
        );
    }

    @Transactional
    public void declineRequest(String token, UUID invitationId, String comment) {
        ExternalPortalAccess access = portalAccessService.touch(token, PortalAudience.VENDOR);
        ProviderInvitation invitation = loadInvitation(invitationId, access);
        if (invitation.getStatus() != InvitationStatus.PENDING) {
            throw new IllegalStateException("Only pending requests can be declined");
        }
        invitation.respond(InvitationStatus.DECLINED, invitationStateMachine, Instant.now());
        invitationPort.saveInvitation(invitation);
        events.publishEvent(new ProviderDeclinedEvent(
            invitation.getServiceRequirementId(),
            invitation.getProviderId(),
            invitation.getId()
        ));
    }

    private ProviderInvitation loadInvitation(UUID invitationId, ExternalPortalAccess access) {
        ProviderInvitation invitation = invitationPort.findInvitationById(invitationId)
            .orElseThrow(() -> new IllegalArgumentException("Vendor request not found"));
        if (!access.getProviderId().equals(invitation.getProviderId())) {
            throw new IllegalArgumentException("Vendor request does not belong to this portal");
        }
        if (!belongsToEvent(invitation, access.getEventId())) {
            throw new IllegalArgumentException("Vendor request does not belong to this event");
        }
        return invitation;
    }

    private VendorPortalRequest toRequest(ProviderInvitation invitation, Proposal proposal) {
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(invitation.getServiceRequirementId())
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found"));
        return new VendorPortalRequest(
            invitation.getId(),
            service.getId(),
            service.getServiceName(),
            service.getCategory(),
            service.getDescription(),
            invitation.getStatus().name(),
            invitation.getSentAt(),
            invitation.getRespondedAt(),
            invitation.getExpiresAt(),
            proposal == null ? null : new VendorPortalQuote(
                proposal.getId(),
                proposal.getTitle(),
                proposal.getProposedAmount(),
                proposal.getCurrency(),
                proposal.getProposedScope(),
                proposal.getStatus().name(),
                proposal.getSubmittedAt(),
                proposal.getReviewedAt(),
                proposal.getReviewNotes()
            )
        );
    }

    private Map<UUID, Proposal> latestProposalsByInvitation(UUID providerId) {
        Map<UUID, Proposal> proposals = new LinkedHashMap<>();
        for (Proposal proposal : proposalPort.findByProviderIdOrderByCreatedAtDesc(providerId)) {
            if (proposal.getInvitationId() != null && !proposals.containsKey(proposal.getInvitationId())) {
                proposals.put(proposal.getInvitationId(), proposal);
            }
        }
        return proposals;
    }

    private boolean belongsToEvent(ProviderInvitation invitation, UUID eventId) {
        if (invitation.getServiceRequirementId() == null) {
            return false;
        }
        return serviceRequirementPort.findServiceRequirementById(invitation.getServiceRequirementId())
            .map(this::eventIdFor)
            .filter(eventId::equals)
            .isPresent();
    }

    private UUID eventIdFor(ServiceRequirement serviceRequirement) {
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(serviceRequirement.getPlanId())
            .orElseThrow(() -> new IllegalArgumentException("Plan not found for service requirement"));
        return plan.getEventId();
    }
}
