package org.i19n.eventorch.modules.event.planning.application;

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
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderAssignmentPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProposalService {

    private final ProposalPort proposalPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final ProviderAssignmentPort assignmentPort;
    private final EventCollaborationService collaborationService;
    private final FinancialControlService financialControlService;
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public List<Proposal> listByServiceRequirement(
        UUID organizationId,
        UUID eventId,
        UUID serviceRequirementId
    ) {
        requireContext(organizationId, eventId, serviceRequirementId);
        return proposalPort.findByServiceRequirementIdOrderByCreatedAtDesc(serviceRequirementId);
    }

    @Transactional(readOnly = true)
    public List<Proposal> listByServiceRequirement(String eventIdOrSlug, UUID serviceRequirementId) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return listByServiceRequirement(tenantContext.getOrganizationId(), event.getId(), serviceRequirementId);
    }

    @Transactional
    public Proposal markUnderReview(
        UUID organizationId,
        UUID eventId,
        UUID serviceRequirementId,
        UUID proposalId,
        UUID actorId
    ) {
        ServiceContext context = requireContext(organizationId, eventId, serviceRequirementId);
        Proposal p = load(serviceRequirementId, proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED) {
            throw new IllegalStateException("Only SUBMITTED proposals can be marked under review; current: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.UNDER_REVIEW);
        Proposal saved = proposalPort.saveProposal(p);
        collaborationService.trackActivity(
            organizationId,
            eventId,
            "PROPOSAL_UNDER_REVIEW",
            EventCollaborationService.PROPOSAL,
            saved.getId(),
            actorId,
            "Proposal under review for " + context.service().getServiceName(),
            null
        );
        return saved;
    }

    @Transactional
    public Proposal markUnderReview(String eventIdOrSlug, UUID serviceRequirementId, UUID proposalId) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return markUnderReview(tenantContext.getOrganizationId(), event.getId(), serviceRequirementId, proposalId, tenantContext.getUserId());
    }

    @Transactional
    public Proposal accept(String eventIdOrSlug, UUID serviceRequirementId, UUID proposalId, String notes) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return accept(tenantContext.getOrganizationId(), event.getId(), serviceRequirementId, proposalId, tenantContext.getUserId(), notes);
    }

    @Transactional
    public Proposal reject(String eventIdOrSlug, UUID serviceRequirementId, UUID proposalId, String notes) {
        Event event = eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventIdOrSlug));
        return reject(tenantContext.getOrganizationId(), event.getId(), serviceRequirementId, proposalId, tenantContext.getUserId(), notes);
    }

    @Transactional
    public Proposal accept(
        UUID organizationId,
        UUID eventId,
        UUID serviceRequirementId,
        UUID proposalId,
        UUID reviewerId,
        String notes
    ) {
        ServiceContext context = requireContext(organizationId, eventId, serviceRequirementId);
        Proposal p = load(serviceRequirementId, proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED && p.getStatus() != ProposalStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Cannot accept proposal in status: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.ACCEPTED);
        p.setReviewedBy(reviewerId);
        p.setReviewedAt(Instant.now());
        p.setReviewNotes(notes);
        Proposal saved = proposalPort.saveProposal(p);

        ServiceRequirement service = context.service();
        service.setAcceptedProposalId(p.getId());
        serviceRequirementPort.saveServiceRequirement(service);

        synchronizeAssignmentFromAcceptedProposal(saved, reviewerId);
        financialControlService.recordAcceptedProposal(
            context.event(), service, saved, reviewerId);
        collaborationService.trackActivity(
            organizationId,
            eventId,
            "PROPOSAL_ACCEPTED",
            EventCollaborationService.PROPOSAL,
            saved.getId(),
            reviewerId,
            "Proposal accepted for " + service.getServiceName(),
            null
        );

        return saved;
    }

    @Transactional
    public Proposal reject(
        UUID organizationId,
        UUID eventId,
        UUID serviceRequirementId,
        UUID proposalId,
        UUID reviewerId,
        String notes
    ) {
        ServiceContext context = requireContext(organizationId, eventId, serviceRequirementId);
        Proposal p = load(serviceRequirementId, proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED && p.getStatus() != ProposalStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Cannot reject proposal in status: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.REJECTED);
        p.setReviewedBy(reviewerId);
        p.setReviewedAt(Instant.now());
        p.setReviewNotes(notes);
        Proposal saved = proposalPort.saveProposal(p);
        collaborationService.trackActivity(
            organizationId,
            eventId,
            "PROPOSAL_REJECTED",
            EventCollaborationService.PROPOSAL,
            saved.getId(),
            reviewerId,
            "Proposal rejected for " + context.service().getServiceName(),
            null
        );
        return saved;
    }

    private Proposal load(UUID serviceRequirementId, UUID proposalId) {
        Proposal proposal = proposalPort.findProposalById(proposalId)
            .orElseThrow(() -> new IllegalArgumentException("Proposal not found: " + proposalId));
        if (!proposal.getServiceRequirementId().equals(serviceRequirementId)) {
            throw new IllegalArgumentException("Proposal does not belong to this service.");
        }
        return proposal;
    }

    private void synchronizeAssignmentFromAcceptedProposal(Proposal proposal, UUID actorId) {
        ProviderAssignment assignment = assignmentPort
            .findByServiceRequirementIdAndProviderId(
                proposal.getServiceRequirementId(),
                proposal.getProviderId()
            )
            .orElseGet(ProviderAssignment::new);
        if (assignment.getId() == null) {
            assignment.setServiceRequirementId(proposal.getServiceRequirementId());
            assignment.setProviderId(proposal.getProviderId());
            assignment.setAssignedAt(Instant.now());
            assignment.setAssignedBy(actorId);
        }
        assignment.setOfferingId(proposal.getOfferingId());
        assignment.setInvitationId(proposal.getInvitationId());
        assignment.setAgreedScope(proposal.getProposedScope());
        assignment.setAgreedCost(proposal.getProposedAmount());
        assignment.setStatus("ACCEPTED");
        assignmentPort.saveAssignment(assignment);
    }

    private ServiceContext requireContext(
        UUID organizationId,
        UUID eventId,
        UUID serviceRequirementId
    ) {
        ServiceRequirement service = serviceRequirementPort.findServiceRequirementById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Service requirement not found: " + serviceRequirementId
            ));
        CorporateEventPlan plan = planPort.findCorporateEventPlanById(service.getPlanId())
            .orElseThrow(() -> new IllegalArgumentException("Event plan not found."));
        if (!eventId.equals(plan.getEventId())) {
            throw new IllegalArgumentException("Service does not belong to this event.");
        }
        Event event = eventPort.findEventById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
        if (!organizationId.equals(event.getOrganizationId())) {
            throw new IllegalArgumentException("Event does not belong to this organization.");
        }
        return new ServiceContext(event, service);
    }

    private record ServiceContext(Event event, ServiceRequirement service) {}
}
