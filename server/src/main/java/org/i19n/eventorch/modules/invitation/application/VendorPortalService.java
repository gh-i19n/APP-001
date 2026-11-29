package org.i19n.eventorch.modules.invitation.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.PackageCommercialService;
import org.i19n.eventorch.modules.event.planning.application.PackageDeliveryService;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProposalPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProposalStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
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

    private final ApplicationTime applicationTime;

    private final ExternalPortalAccessService portalAccessService;
    private final org.i19n.eventorch.modules.invitation.application.port.ProviderInvitationPort invitationPort;
    private final ProposalPort proposalPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final InvitationStatusStateMachine invitationStateMachine;
    private final ApplicationEventPublisher events;
    private final EventCollaborationService collaborationService;
    private final CoordinationCommercialPort commercialPort;
    private final CommercialPositionCalculator commercialPositionCalculator;
    private final PackageCommercialService packageCommercialService;
    private final PackageDeliveryService packageDeliveryService;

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

    /** Read-only award information shown to a provider after the planner awards its service. */
    public record VendorPortalAwardedService(
        UUID engagementId,
        String packageName,
        String serviceName,
        String brief,
        String status,
        BigDecimal committedAmount,
        BigDecimal invoicedAmount,
        BigDecimal paidAmount,
        String currency,
        java.time.LocalDate targetDeliveryDate,
        String latestInvoiceStatus,
        String latestInvoiceReference,
        String latestInvoiceMessage,
        List<VendorPortalDeliverable> deliverables
    ) {}

    /** Provider-safe projection of one output that can be handed over for review. */
    public record VendorPortalDeliverable(
        UUID deliverableId,
        String name,
        String description,
        String acceptanceCriteria,
        String status,
        java.time.LocalDate dueDate,
        Instant submittedAt,
        String submissionEvidenceUrl,
        String submissionNote
    ) {}

    public record VendorPortalView(
        UUID accessId,
        String accessStatus,
        UUID eventId,
        String eventName,
        java.time.LocalDate eventDate,
        String vendorName,
        List<VendorPortalRequest> requests,
        List<VendorPortalAwardedService> awardedServices
    ) {}

    public record SubmitQuoteCommand(
        String title,
        BigDecimal proposedAmount,
        String currency,
        String proposedScope,
        String terms
    ) {}

    /** Input for one invoice submitted against an awarded provider service. */
    public record SubmitInvoiceCommand(
        UUID engagementId,
        BigDecimal amount,
        String reference,
        String description,
        java.time.LocalDate invoiceDate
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
        List<VendorPortalAwardedService> awardedServices = awardedServices(access);
        return new VendorPortalView(
            access.getId(),
            access.getAccessStatus().name(),
            event.getId(),
            event.getName(),
            event.getStartDate(),
            access.getDisplayName(),
            requests,
            awardedServices
        );
    }

    /** Loads only the provider's awarded service relationships for this event. */
    private List<VendorPortalAwardedService> awardedServices(ExternalPortalAccess access) {
        CommercialBudget budget = commercialPort.findBudgetByEventId(access.getEventId()).orElse(null);
        if (budget == null) {
            return List.of();
        }
        List<CommercialLedgerEntry> entries = commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        CorporateEventPlan plan = planPort.findFirstByEventIdOrderByCreatedAtDesc(access.getEventId()).orElse(null);
        if (plan == null) {
            return List.of();
        }
        return commercialPort.findPackagesByPlanId(plan.getId()).stream()
            .flatMap(deliveryPackage -> commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId()).stream()
                .filter(engagement -> access.getProviderId().equals(engagement.getProviderId()))
                .filter(engagement -> isAwarded(engagement.getLifecycleStatus()))
                .map(engagement -> toAwardedService(deliveryPackage, engagement, budget, entries)))
            .toList();
    }

    /** Keeps portal visibility aligned with the provider relationship lifecycle. */
    private boolean isAwarded(ServiceEngagementStatus status) {
        return status == ServiceEngagementStatus.AWARDED
            || status == ServiceEngagementStatus.CONTRACTED
            || status == ServiceEngagementStatus.IN_DELIVERY
            || status == ServiceEngagementStatus.DELIVERED
            || status == ServiceEngagementStatus.ACCEPTED
            || status == ServiceEngagementStatus.CLOSED;
    }

    /** Projects the canonical commercial position into provider-safe read data. */
    private VendorPortalAwardedService toAwardedService(
        DeliveryPackage deliveryPackage,
        ServiceEngagement engagement,
        CommercialBudget budget,
        List<CommercialLedgerEntry> entries
    ) {
        var position = commercialPositionCalculator.calculatePackage(
            deliveryPackage.getId(),
            commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId()),
            entries,
            commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId())
        ).services().stream()
            .filter(item -> engagement.getId().equals(item.serviceEngagementId()))
            .findFirst()
            .orElseThrow();
        String currency = entries.stream()
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.COMMITMENT)
            .map(CommercialLedgerEntry::getCurrency)
            .findFirst()
            .orElse(budget.getCurrency());
        CommercialLedgerEntry latestInvoice = entries.stream()
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .max(Comparator.comparing(CommercialLedgerEntry::getCreatedAt))
            .orElse(null);
        return new VendorPortalAwardedService(
            engagement.getId(),
            deliveryPackage.getName(),
            engagement.getName(),
            engagement.getBrief(),
            engagement.getLifecycleStatus().name(),
            position.committed(),
            position.invoiced(),
            position.paid(),
            currency,
            engagement.getTargetDeliveryDate(),
            latestInvoice == null ? null : latestInvoice.getStatus().name(),
            latestInvoice == null ? null : latestInvoice.getReference(),
            latestInvoice == null ? null : latestInvoice.getDescription(),
            commercialPort.findDeliverablesByPackageId(deliveryPackage.getId()).stream()
                .filter(item -> engagement.getId().equals(item.getServiceEngagementId()))
                .map(item -> new VendorPortalDeliverable(
                    item.getId(), item.getName(), item.getDescription(), item.getAcceptanceCriteria(),
                    item.getStatus().name(), item.getDueDate(), item.getSubmittedAt(),
                    item.getSubmissionEvidenceUrl(), item.getSubmissionNote()))
                .toList()
        );
    }

    /** Input for a provider handover of one awarded deliverable. */
    public record SubmitDeliverableCommand(
        UUID deliverableId,
        String evidenceUrl,
        String note
    ) {}

    /** Validates the portal token and records provider evidence on its deliverable. */
    @Transactional
    public void submitDeliverable(String token, SubmitDeliverableCommand command) {
        ExternalPortalAccess access = portalAccessService.touch(token, PortalAudience.VENDOR);
        CorporateEventPlan plan = planPort.findFirstByEventIdOrderByCreatedAtDesc(access.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event plan not found"));
        for (DeliveryPackage deliveryPackage : commercialPort.findPackagesByPlanId(plan.getId())) {
            if (commercialPort.findDeliverableByIdAndPackageId(command.deliverableId(), deliveryPackage.getId()).isPresent()) {
                packageDeliveryService.submitDeliverableForProvider(
                    access.getEventId().toString(),
                    deliveryPackage.getId(),
                    command.deliverableId(),
                    access.getProviderId(),
                    command.evidenceUrl(),
                    command.note()
                );
                return;
            }
        }
        throw new IllegalArgumentException("Deliverable not found for this vendor portal.");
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
        invitation.respond(InvitationStatus.ACCEPTED, invitationStateMachine, applicationTime.now());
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
        proposal.setSubmittedAt(applicationTime.now());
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
        invitation.respond(InvitationStatus.DECLINED, invitationStateMachine, applicationTime.now());
        invitationPort.saveInvitation(invitation);
        events.publishEvent(new ProviderDeclinedEvent(
            invitation.getServiceRequirementId(),
            invitation.getProviderId(),
            invitation.getId()
        ));
    }

    /** Submits a pending invoice after proving the provider owns the awarded service. */
    @Transactional
    public void submitInvoice(String token, SubmitInvoiceCommand command) {
        ExternalPortalAccess access = portalAccessService.touch(token, PortalAudience.VENDOR);
        CorporateEventPlan plan = planPort.findFirstByEventIdOrderByCreatedAtDesc(access.getEventId())
            .orElseThrow(() -> new IllegalArgumentException("Event plan not found"));
        DeliveryPackage targetPackage = null;
        ServiceEngagement targetEngagement = null;
        for (DeliveryPackage deliveryPackage : commercialPort.findPackagesByPlanId(plan.getId())) {
            for (ServiceEngagement engagement : commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId())) {
                if (engagement.getId().equals(command.engagementId())
                    && access.getProviderId().equals(engagement.getProviderId())
                    && isAwarded(engagement.getLifecycleStatus())) {
                    targetPackage = deliveryPackage;
                    targetEngagement = engagement;
                }
            }
        }
        if (targetPackage == null || targetEngagement == null) {
            throw new IllegalArgumentException("Awarded service not found for this vendor portal.");
        }
        final DeliveryPackage awardedPackage = targetPackage;
        final ServiceEngagement awardedEngagement = targetEngagement;
        CommercialBudget budget = commercialPort.findBudgetByEventId(access.getEventId())
            .orElseThrow(() -> new IllegalStateException("The event commercial budget is unavailable."));
        CommercialLedgerEntry commitment = commercialPort.findLedgerEntriesByBudgetId(budget.getId()).stream()
            .filter(entry -> awardedEngagement.getId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.COMMITMENT)
            .filter(entry -> entry.getStatus() == CommercialLedgerStatus.APPROVED
                || entry.getStatus() == CommercialLedgerStatus.POSTED)
            .findFirst()
            .orElseThrow(() -> new IllegalStateException("This service does not have an approved commitment."));
        packageCommercialService.appendExternalInvoice(
            access.getEventId().toString(),
            awardedPackage.getId(),
            access.getProviderId(),
            new PackageCommercialService.AppendLedgerEntryCommand(
                commercialPort.findActiveAllocationsByPackageId(awardedPackage.getId()).stream()
                    .findFirst().map(item -> item.getId()).orElse(null),
                awardedEngagement.getId(),
                commitment.getId(),
                null,
                CommercialLedgerEntryType.INVOICE,
                CommercialLedgerStatus.PENDING_APPROVAL,
                command.amount(),
                budget.getCurrency(),
                command.reference(),
                command.description(),
                command.invoiceDate()
            )
        );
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
