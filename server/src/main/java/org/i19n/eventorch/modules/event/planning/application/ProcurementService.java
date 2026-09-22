package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpCandidate;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpProposal;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpCandidateStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.RfpProposalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;

/** Owns RFP preparation, vendor shortlisting, proposal evaluation, and award. */
@Service
@RequiredArgsConstructor
public class ProcurementService {

    private final ProcurementPort procurementPort;
    private final CoordinationCommercialPort commercialPort;
    private final PackageCommercialService packageCommercialService;
    private final EventCollaborationPort eventPort;
    private final ProviderCatalogPort providerCatalogPort;
    private final TenantContext tenantContext;

    /** Loads the complete procurement workspace for one event. */
    @Transactional(readOnly = true)
    public ProcurementWorkspace getWorkspace(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        List<RfpView> rfps = procurementPort.findActiveRfpsByEventId(event.getId()).stream()
            .map(rfp -> new RfpView(
                rfp,
                procurementPort.findCandidatesByRfpId(rfp.getId()),
                procurementPort.findProposalsByRfpId(rfp.getId())))
            .toList();
        return new ProcurementWorkspace(event.getId(), rfps);
    }

    /** Creates an RFP draft beneath an external service need, without inviting vendors yet. */
    @Transactional
    public ProcurementRfp createRfp(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        CreateRfpCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        requireEngagement(packageId, engagementId);
        procurementPort.findActiveRfpByEngagementId(engagementId).ifPresent(item -> {
            throw new IllegalStateException("This service need already has an active RFP.");
        });
        if (isBlank(command.title()) || isBlank(command.scope())
            || isBlank(command.evaluationCriteria())) {
            throw new IllegalArgumentException(
                "RFP title, requested scope, and evaluation criteria are required.");
        }
        ProcurementRfp rfp = new ProcurementRfp();
        rfp.setEventId(event.getId());
        rfp.setDeliveryPackageId(packageId);
        rfp.setServiceEngagementId(engagementId);
        rfp.setTitle(command.title().trim());
        rfp.setScope(command.scope().trim());
        rfp.setEvaluationCriteria(command.evaluationCriteria().trim());
        rfp.setResponseDeadline(command.responseDeadline());
        return procurementPort.saveRfp(rfp);
    }

    /**
     * Revises a draft before it is shared with suppliers. Issued RFPs are
     * immutable so candidates never respond to a silently changed brief.
     */
    @Transactional
    public ProcurementRfp updateRfp(
        String eventIdOrSlug,
        UUID rfpId,
        UpdateRfpCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.DRAFT) {
            throw new IllegalStateException("Only an RFP draft can be edited. Create an amendment after issuing it.");
        }
        if (isBlank(command.title()) || isBlank(command.scope())
            || isBlank(command.evaluationCriteria())) {
            throw new IllegalArgumentException(
                "RFP title, requested scope, and evaluation criteria are required.");
        }
        rfp.setTitle(command.title().trim());
        rfp.setScope(command.scope().trim());
        rfp.setEvaluationCriteria(command.evaluationCriteria().trim());
        rfp.setResponseDeadline(command.responseDeadline());
        return procurementPort.saveRfp(rfp);
    }

    /** Adds a provider-directory company to an RFP shortlist. */
    @Transactional
    public RfpCandidate shortlist(
        String eventIdOrSlug,
        UUID rfpId,
        UUID providerId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.DRAFT
            && rfp.getStatus() != ProcurementRfpStatus.ISSUED) {
            throw new IllegalStateException(
                "Vendors can be added while the RFP is being prepared or awaiting responses.");
        }
        Provider provider = providerCatalogPort
            .findProviderByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new NoSuchElementException("Vendor not found."));
        boolean duplicate = procurementPort.findCandidatesByRfpId(rfpId).stream()
            .anyMatch(item -> item.getProviderId().equals(providerId));
        if (duplicate) {
            throw new IllegalStateException("This vendor is already on the RFP shortlist.");
        }
        RfpCandidate candidate = new RfpCandidate();
        candidate.setRfpId(rfpId);
        candidate.setProviderId(provider.getId());
        candidate.setProviderName(provider.getName());
        candidate.setContactEmail(provider.getContactEmail());
        candidate.setContactPhone(provider.getContactPhone());
        if (rfp.getStatus() == ProcurementRfpStatus.ISSUED) {
            candidate.setStatus(RfpCandidateStatus.INVITED);
            candidate.setInvitedAt(Instant.now());
        }
        return procurementPort.saveCandidate(candidate);
    }

    /** Extends an issued RFP only when vendors have not yet responded. */
    @Transactional
    public ProcurementRfp extendResponseDeadline(
        String eventIdOrSlug,
        UUID rfpId,
        LocalDate responseDeadline
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.ISSUED) {
            throw new IllegalStateException("Only an RFP awaiting responses can have its deadline extended.");
        }
        if (responseDeadline == null || !responseDeadline.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Choose a new response deadline after today.");
        }
        if (!procurementPort.findProposalsByRfpId(rfpId).isEmpty()) {
            throw new IllegalStateException("Responses have been received. Review them instead of extending the deadline.");
        }
        rfp.setResponseDeadline(responseDeadline);
        return procurementPort.saveRfp(rfp);
    }

    /** Issues the RFP to every shortlisted vendor in one deliberate action. */
    @Transactional
    public ProcurementRfp issue(String eventIdOrSlug, UUID rfpId) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.DRAFT) {
            throw new IllegalStateException("Only a draft RFP can be issued.");
        }
        List<RfpCandidate> candidates = procurementPort.findCandidatesByRfpId(rfpId);
        if (candidates.isEmpty()) {
            throw new IllegalStateException("Shortlist at least one vendor before issuing the RFP.");
        }
        Instant issuedAt = Instant.now();
        candidates.forEach(candidate -> {
            candidate.setStatus(RfpCandidateStatus.INVITED);
            candidate.setInvitedAt(issuedAt);
            procurementPort.saveCandidate(candidate);
        });
        rfp.setStatus(ProcurementRfpStatus.ISSUED);
        rfp.setIssuedAt(issuedAt);
        return procurementPort.saveRfp(rfp);
    }

    /** Records a proposal received from an invited vendor. */
    @Transactional
    public RfpProposal recordProposal(
        String eventIdOrSlug,
        UUID rfpId,
        UUID candidateId,
        RecordProposalCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        RfpCandidate candidate = procurementPort
            .findCandidateByIdAndRfpId(candidateId, rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP vendor not found."));
        if (candidate.getStatus() != RfpCandidateStatus.INVITED) {
            throw new IllegalStateException("Only an invited vendor can submit a proposal.");
        }
        if (command.amount() == null || command.amount().signum() <= 0
            || isBlank(command.currency()) || isBlank(command.deliverySummary())) {
            throw new IllegalArgumentException(
                "Proposal amount, currency, and delivery summary are required.");
        }
        RfpProposal proposal = new RfpProposal();
        proposal.setRfpId(rfpId);
        proposal.setCandidateId(candidateId);
        proposal.setProposedAmount(command.amount());
        proposal.setCurrency(command.currency().trim().toUpperCase());
        proposal.setDeliverySummary(command.deliverySummary().trim());
        proposal.setTerms(trimToNull(command.terms()));
        proposal.setValidUntil(command.validUntil());
        RfpProposal saved = procurementPort.saveProposal(proposal);
        candidate.setStatus(RfpCandidateStatus.RESPONDED);
        candidate.setRespondedAt(Instant.now());
        procurementPort.saveCandidate(candidate);
        rfp.setStatus(ProcurementRfpStatus.RESPONSES_RECEIVED);
        procurementPort.saveRfp(rfp);
        return saved;
    }

    /** Marks one received proposal as the planner's recommendation. */
    @Transactional
    public RfpProposal recommend(String eventIdOrSlug, UUID rfpId, UUID proposalId) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        RfpProposal proposal = requireProposal(rfpId, proposalId);
        procurementPort.findProposalsByRfpId(rfpId).stream()
            .filter(item -> item.getStatus() == RfpProposalStatus.RECOMMENDED)
            .forEach(item -> {
                item.setStatus(RfpProposalStatus.UNDER_REVIEW);
                procurementPort.saveProposal(item);
            });
        proposal.setStatus(RfpProposalStatus.RECOMMENDED);
        rfp.setStatus(ProcurementRfpStatus.RECOMMENDED);
        procurementPort.saveRfp(rfp);
        RfpProposal saved = procurementPort.saveProposal(proposal);
        recordSupplierQuote(event, rfp, saved);
        return saved;
    }

    /** Awards the recommended proposal and binds the selected vendor to the service engagement. */
    @Transactional
    public RfpProposal award(String eventIdOrSlug, UUID rfpId, UUID proposalId) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        RfpProposal proposal = requireProposal(rfpId, proposalId);
        if (proposal.getStatus() != RfpProposalStatus.RECOMMENDED) {
            throw new IllegalStateException("Recommend the preferred proposal before awarding it.");
        }
        RfpCandidate candidate = procurementPort
            .findCandidateByIdAndRfpId(proposal.getCandidateId(), rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP vendor not found."));
        ServiceEngagement engagement =
            requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId());
        proposal.setStatus(RfpProposalStatus.AWARDED);
        rfp.setStatus(ProcurementRfpStatus.AWARDED);
        rfp.setAwardedAt(Instant.now());
        engagement.setProviderId(candidate.getProviderId());
        engagement.setSelectedProposalId(proposal.getId());
        engagement.setLifecycleStatus(ServiceEngagementStatus.AWARDED);
        commercialPort.saveEngagement(engagement);
        recordCommitment(event, rfp, proposal);
        procurementPort.saveRfp(rfp);
        return procurementPort.saveProposal(proposal);
    }

    /** Records the recommended supplier quote as the current forecast evidence. */
    private void recordSupplierQuote(
        Event event,
        ProcurementRfp rfp,
        RfpProposal proposal
    ) {
        CommercialBudget budget = requireCommercialBudget(event.getId());
        PackageAllocation allocation = requirePackageAllocation(rfp.getDeliveryPackageId());
        CommercialLedgerEntry previousQuote = commercialPort
            .findLedgerEntriesByBudgetId(budget.getId()).stream()
            .filter(entry -> rfp.getServiceEngagementId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.SUPPLIER_QUOTE)
            .filter(entry -> entry.getStatus() == CommercialLedgerStatus.APPROVED
                || entry.getStatus() == CommercialLedgerStatus.POSTED)
            .max(java.util.Comparator.comparing(CommercialLedgerEntry::getCreatedAt))
            .orElse(null);
        packageCommercialService.appendEntry(
            event.getId().toString(),
            rfp.getDeliveryPackageId(),
            new PackageCommercialService.AppendLedgerEntryCommand(
                allocation.getId(),
                rfp.getServiceEngagementId(),
                null,
                previousQuote == null ? null : previousQuote.getId(),
                CommercialLedgerEntryType.SUPPLIER_QUOTE,
                CommercialLedgerStatus.APPROVED,
                proposal.getProposedAmount(),
                proposal.getCurrency(),
                "RFP-PROPOSAL:" + proposal.getId(),
                proposal.getDeliverySummary(),
                LocalDate.now()
            )
        );
    }

    /** Records the awarded quote as a commitment linked to its quote evidence. */
    private void recordCommitment(
        Event event,
        ProcurementRfp rfp,
        RfpProposal proposal
    ) {
        CommercialBudget budget = requireCommercialBudget(event.getId());
        PackageAllocation allocation = requirePackageAllocation(rfp.getDeliveryPackageId());
        CommercialLedgerEntry quote = commercialPort.findLedgerEntriesByBudgetId(budget.getId()).stream()
            .filter(entry -> rfp.getServiceEngagementId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.SUPPLIER_QUOTE)
            .filter(entry -> ("RFP-PROPOSAL:" + proposal.getId()).equals(entry.getReference()))
            .findFirst()
            .orElseThrow(() -> new IllegalStateException(
                "The recommended supplier quote must be recorded before it can be awarded."));
        packageCommercialService.appendEntry(
            event.getId().toString(),
            rfp.getDeliveryPackageId(),
            new PackageCommercialService.AppendLedgerEntryCommand(
                allocation.getId(),
                rfp.getServiceEngagementId(),
                quote.getId(),
                null,
                CommercialLedgerEntryType.COMMITMENT,
                CommercialLedgerStatus.APPROVED,
                proposal.getProposedAmount(),
                proposal.getCurrency(),
                "RFP-AWARD:" + proposal.getId(),
                "Awarded supplier proposal",
                LocalDate.now()
            )
        );
    }

    /** Loads the executable Coordination budget for one event. */
    private CommercialBudget requireCommercialBudget(UUID eventId) {
        return commercialPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalStateException(
                "The event does not have an executable Coordination budget."));
    }

    /** Loads the package's single authoritative funding allocation. */
    private PackageAllocation requirePackageAllocation(UUID packageId) {
        return commercialPort.findActiveAllocationsByPackageId(packageId).stream()
            .findFirst()
            .orElseThrow(() -> new IllegalStateException(
                "Set the package funding before selecting a supplier."));
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Resolves a package inside the event boundary. */
    private DeliveryPackage requirePackage(Event event, UUID packageId) {
        return commercialPort.findPackageByIdAndEventId(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
    }

    /** Resolves an external service need inside its package. */
    private ServiceEngagement requireEngagement(UUID packageId, UUID engagementId) {
        return commercialPort.findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("External service need not found."));
    }

    /** Resolves an RFP inside the event boundary. */
    private ProcurementRfp requireRfp(Event event, UUID rfpId) {
        return procurementPort.findRfpByIdAndEventId(rfpId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("RFP not found."));
    }

    /** Resolves a proposal inside its RFP. */
    private RfpProposal requireProposal(UUID rfpId, UUID proposalId) {
        return procurementPort.findProposalByIdAndRfpId(proposalId, rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP proposal not found."));
    }

    /** Tests required planner text before a procurement mutation. */
    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    /** Converts optional blank form values to null. */
    private String trimToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    /** Input for preparing an RFP draft. */
    public record CreateRfpCommand(
        String title,
        String scope,
        String evaluationCriteria,
        LocalDate responseDeadline
    ) {}

    /** Input for revising an RFP draft before it is issued. */
    public record UpdateRfpCommand(
        String title,
        String scope,
        String evaluationCriteria,
        LocalDate responseDeadline
    ) {}

    /** Input for recording a vendor's submitted proposal. */
    public record RecordProposalCommand(
        BigDecimal amount,
        String currency,
        String deliverySummary,
        String terms,
        LocalDate validUntil
    ) {}

    /** Read model for one RFP and its vendor responses. */
    public record RfpView(
        ProcurementRfp rfp,
        List<RfpCandidate> candidates,
        List<RfpProposal> proposals
    ) {}

    /** Read model for the complete event procurement workspace. */
    public record ProcurementWorkspace(UUID eventId, List<RfpView> rfps) {}
}
