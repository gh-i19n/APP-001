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
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.email.EmailDeliveryPort;
import org.i19n.eventorch.shared.email.EmailDeliveryException;
import org.i19n.eventorch.shared.email.EmailMessage;
import org.i19n.eventorch.shared.email.EventorchEmailTemplateRenderer;
import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.HexFormat;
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
    private final EmailDeliveryPort emailDeliveryPort;
    private final PlatformTransactionManager transactionManager;
    private final ApplicationTime applicationTime;

    private static final SecureRandom INVITATION_RANDOM = new SecureRandom();

    @Value("${eventorch.vendor-portal-url:http://localhost:3008}")
    private String vendorPortalUrl;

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
        return new ProcurementWorkspace(
            event.getId(), event.getTimezone(),
            applicationTime.todayForEventIfKnown(event).orElse(null), rfps);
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
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        ServiceEngagement engagement = requireEngagement(packageId, engagementId);
        requireActiveSourcing(deliveryPackage, engagement);
        validateResponseDeadline(
            event, deliveryPackage, engagement, command.responseDeadline());
        if (engagement.getLifecycleStatus() != ServiceEngagementStatus.NEED_IDENTIFIED
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.BRIEF_READY
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.SOURCING
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.QUOTES_RECEIVED
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.RECOMMENDED
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.AWARD_PENDING) {
            throw new IllegalStateException("A service already in delivery cannot start an RFP.");
        }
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
            throw new IllegalStateException("Issued supplier requests cannot be edited. The original scope remains the basis for supplier quotes; ask the Lead Planner to review any required scope change.");
        }
        if (isBlank(command.title()) || isBlank(command.scope())
            || isBlank(command.evaluationCriteria())) {
            throw new IllegalArgumentException(
                "RFP title, requested scope, and evaluation criteria are required.");
        }
        DeliveryPackage deliveryPackage = requirePackage(event, rfp.getDeliveryPackageId());
        ServiceEngagement engagement = requireEngagement(
            rfp.getDeliveryPackageId(), rfp.getServiceEngagementId());
        validateResponseDeadline(
            event, deliveryPackage, engagement, command.responseDeadline());
        rfp.setTitle(command.title().trim());
        rfp.setScope(command.scope().trim());
        rfp.setEvaluationCriteria(command.evaluationCriteria().trim());
        rfp.setResponseDeadline(command.responseDeadline());
        return procurementPort.saveRfp(rfp);
    }

    /** Adds a provider-directory company to an RFP shortlist without inviting it. */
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
        candidate.setSupplierOrganizationId(provider.getSupplierOrganizationId());
        candidate.setProviderName(provider.getName());
        candidate.setContactEmail(provider.getContactEmail());
        candidate.setContactPhone(provider.getContactPhone());
        return procurementPort.saveCandidate(candidate);
    }

    /** Removes a shortlisted vendor before an invitation or proposal creates an audit trail. */
    @Transactional
    public void removeShortlistedCandidate(
        String eventIdOrSlug,
        UUID rfpId,
        UUID candidateId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.DRAFT
            && rfp.getStatus() != ProcurementRfpStatus.ISSUED) {
            throw new IllegalStateException(
                "A supplier can only be removed before the RFP is closed or awarded.");
        }
        RfpCandidate candidate = procurementPort.findCandidateByIdAndRfpId(candidateId, rfpId)
            .orElseThrow(() -> new NoSuchElementException("Shortlisted vendor not found."));
        if (candidate.getStatus() != RfpCandidateStatus.SHORTLISTED) {
            throw new IllegalStateException(
                "A supplier can only be removed before an invitation is sent. Revoke an active invitation instead.");
        }
        boolean hasProposal = procurementPort.findProposalsByRfpId(rfpId).stream()
            .anyMatch(proposal -> proposal.getCandidateId().equals(candidateId));
        if (hasProposal) {
            throw new IllegalStateException(
                "A supplier with a submitted proposal cannot be removed from the RFP.");
        }
        procurementPort.deleteCandidate(candidate);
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
        if (responseDeadline == null
            || !responseDeadline.isAfter(applicationTime.todayForEvent(event))) {
            throw new IllegalArgumentException("Choose a new response deadline after today in the event timezone.");
        }
        DeliveryPackage deliveryPackage = requirePackage(event, rfp.getDeliveryPackageId());
        ServiceEngagement engagement = requireEngagement(
            rfp.getDeliveryPackageId(), rfp.getServiceEngagementId());
        validateResponseDeadline(event, deliveryPackage, engagement, responseDeadline);
        if (!procurementPort.findProposalsByRfpId(rfpId).isEmpty()) {
            throw new IllegalStateException("Responses have been received. Review them instead of extending the deadline.");
        }
        rfp.setResponseDeadline(responseDeadline);
        return procurementPort.saveRfp(rfp);
    }

    /** Opens the RFP for sourcing; individual supplier invitations are sent separately. */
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
        Instant issuedAt = applicationTime.now();
        rfp.setStatus(ProcurementRfpStatus.ISSUED);
        rfp.setIssuedAt(issuedAt);
        return procurementPort.saveRfp(rfp);
    }

    /** Sends one issued RFP to one shortlisted supplier by email. */
    public RfpCandidate inviteCandidate(
        String eventIdOrSlug,
        UUID rfpId,
        UUID candidateId,
        String recipientEmail
    ) {
        TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);
        Invitation invitation = transactionTemplate.execute(status -> prepareInvitation(
            eventIdOrSlug, rfpId, candidateId, recipientEmail));
        if (invitation == null) throw new IllegalStateException("Invitation could not be prepared.");
        try {
            emailDeliveryPort.sendHtml(invitation.message());
        } catch (RuntimeException exception) {
            transactionTemplate.executeWithoutResult(status -> {
                RfpCandidate candidate = procurementPort.findCandidateById(invitation.candidateId())
                    .orElseThrow(() -> new NoSuchElementException("RFP supplier not found."));
                if (candidate.getStatus() == RfpCandidateStatus.INVITED
                    && hashInvitationToken(invitation.token()).equals(candidate.getInvitationTokenHash())) {
                    candidate.setStatus(RfpCandidateStatus.DELIVERY_FAILED);
                    procurementPort.saveCandidate(candidate);
                }
            });
            throw new EmailDeliveryException(
                "The invitation was saved, but email delivery could not be confirmed. Retry sending it.", exception);
        }
        return transactionTemplate.execute(status -> procurementPort.findCandidateById(invitation.candidateId())
            .orElseThrow(() -> new NoSuchElementException("RFP supplier not found.")));
    }

    private Invitation prepareInvitation(
        String eventIdOrSlug, UUID rfpId, UUID candidateId, String recipientEmail
    ) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.ISSUED
            && rfp.getStatus() != ProcurementRfpStatus.RESPONSES_RECEIVED) {
            throw new IllegalStateException("Issue the RFP before inviting suppliers.");
        }
        if (applicationTime.deadlineHasPassed(rfp.getResponseDeadline(), event)) {
            throw new IllegalStateException("The quote deadline has passed. Extend it before inviting suppliers.");
        }
        RfpCandidate candidate = procurementPort.findCandidateByIdAndRfpId(candidateId, rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP supplier not found."));
        if (candidate.getStatus() == RfpCandidateStatus.RESPONDED
            || candidate.getStatus() == RfpCandidateStatus.DECLINED) {
            throw new IllegalStateException("This supplier has already responded.");
        }
        if (isBlank(recipientEmail) || !recipientEmail.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalStateException("Add a supplier email address before sending the quote request.");
        }
        String normalizedRecipientEmail = recipientEmail.trim();
        if (!emailDeliveryPort.available()) {
            throw new EmailDeliveryException(
                "Email delivery is not configured. Configure Eventorch email delivery before sending invitations.");
        }

        String token = newInvitationToken();
        Instant now = applicationTime.now();
        boolean recipientChanged = candidate.getContactEmail() != null
            && !candidate.getContactEmail().equalsIgnoreCase(normalizedRecipientEmail);
        if (recipientChanged) {
            procurementPort.deleteRetainedInvitationTokens(candidateId);
        } else if (candidate.getInvitationTokenHash() != null
            && candidate.getInvitationExpiresAt() != null
            && candidate.getInvitationExpiresAt().isAfter(now)) {
            procurementPort.retainInvitationToken(candidateId,
                candidate.getInvitationTokenHash(), candidate.getInvitationExpiresAt());
        }
        Instant expiresAt = now.plus(Duration.ofDays(14));
        if (rfp.getResponseDeadline() != null) {
            Instant deadlineExpiry = applicationTime.startOfEventDay(
                rfp.getResponseDeadline().plusDays(1), event);
            if (deadlineExpiry.isAfter(expiresAt)) expiresAt = deadlineExpiry;
        }
        String quoteUrl = vendorPortalUrl.replaceAll("/$", "") + "/quote/" + token;
        String body = EventorchEmailTemplateRenderer.paragraphHtml(
                "You are invited to submit a quote for "
                    + EventorchEmailTemplateRenderer.strong(rfp.getTitle()) + ".")
            + EventorchEmailTemplateRenderer.paragraph(
                "Event: " + event.getName())
            + EventorchEmailTemplateRenderer.paragraph(
                "Event date: " + (event.getStartDate() == null ? "To be confirmed" : event.getStartDate()))
            + (event.getVenueAddress() == null || event.getVenueAddress().isBlank() ? ""
                : EventorchEmailTemplateRenderer.paragraph("Location: " + event.getVenueAddress()))
            + EventorchEmailTemplateRenderer.paragraph(
                "Service scope: " + rfp.getScope())
            + EventorchEmailTemplateRenderer.paragraph(
                "Evaluation criteria: " + rfp.getEvaluationCriteria())
            + (rfp.getResponseDeadline() == null ? "" : EventorchEmailTemplateRenderer.paragraph(
                "Please respond by " + rfp.getResponseDeadline() + "."));
        String html = EventorchEmailTemplateRenderer.render(
            "Quote request",
            candidate.getProviderName(),
            body,
            "Review request and submit quote",
            quoteUrl,
            "This link is for this supplier and quote request. Contact the event planning team if it reached the wrong person."
        );

        candidate.setInvitationTokenHash(hashInvitationToken(token));
        candidate.setInvitationExpiresAt(expiresAt);
        candidate.setInvitationOpenedAt(null);
        candidate.setInvitedAt(now);
        candidate.setContactEmail(normalizedRecipientEmail);
        candidate.setStatus(RfpCandidateStatus.INVITED);
        procurementPort.saveCandidate(candidate);
        return new Invitation(candidateId, token, new EmailMessage(
            normalizedRecipientEmail, "Quote request: " + rfp.getTitle(), html));
    }

    private record Invitation(UUID candidateId, String token, EmailMessage message) {}

    /** Revokes one supplier's quote-request link without changing other candidates. */
    @Transactional
    public RfpCandidate revokeCandidateInvitation(
        String eventIdOrSlug,
        UUID rfpId,
        UUID candidateId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireRfp(event, rfpId);
        RfpCandidate candidate = procurementPort.findCandidateByIdAndRfpId(candidateId, rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP supplier not found."));
        if (candidate.getStatus() != RfpCandidateStatus.INVITED
            && candidate.getStatus() != RfpCandidateStatus.DELIVERY_FAILED) {
            throw new IllegalStateException("Only an unanswered supplier invitation can be revoked.");
        }
        candidate.setInvitationTokenHash(null);
        candidate.setInvitationExpiresAt(null);
        procurementPort.deleteRetainedInvitationTokens(candidateId);
        candidate.setStatus(RfpCandidateStatus.REVOKED);
        candidate.setResponseNote(null);
        return procurementPort.saveCandidate(candidate);
    }

    /** Resolves a public supplier link and records that the quote request was opened. */
    @Transactional
    public PublicQuoteRequest getQuoteRequest(String token) {
        RfpCandidate candidate = loadInvitationCandidate(token);
        if (candidate.getInvitationOpenedAt() == null) {
            candidate.setInvitationOpenedAt(applicationTime.now());
            procurementPort.saveCandidate(candidate);
        }
        return toPublicQuoteRequest(candidate);
    }

    private PublicQuoteRequest toPublicQuoteRequest(RfpCandidate candidate) {
        ProcurementRfp rfp = procurementPort.findRfpById(candidate.getRfpId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        Event event = eventPort.findEventById(rfp.getEventId())
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
        DeliveryPackage deliveryPackage = commercialPort.findPackageByIdAndEventId(rfp.getDeliveryPackageId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        ServiceEngagement engagement = requireEngagement(deliveryPackage.getId(), rfp.getServiceEngagementId());
        boolean active = isActiveSourcing(deliveryPackage, engagement)
            && (rfp.getStatus() == ProcurementRfpStatus.ISSUED
                || rfp.getStatus() == ProcurementRfpStatus.RESPONSES_RECEIVED);
        String deadlineState = responseDeadlineState(rfp.getResponseDeadline(), event, active);
        return new PublicQuoteRequest(
            candidate.getProviderName(), event.getName(), event.getStartDate(), event.getVenueAddress(),
            rfp.getTitle(), rfp.getScope(), rfp.getEvaluationCriteria(),
            commercialPort.findBudgetByEventId(event.getId())
                .map(CommercialBudget::getCurrency).orElse(null),
            rfp.getResponseDeadline(), event.getTimezone(),
            applicationTime.hasValidEventTimezone(event),
            deadlineState,
            candidate.getStatus().name(),
            (candidate.getStatus() == RfpCandidateStatus.INVITED
                || candidate.getStatus() == RfpCandidateStatus.DELIVERY_FAILED)
                && active
                && (rfp.getResponseDeadline() == null || "OPEN".equals(deadlineState)));
    }

    /** Records a proposal submitted through the supplier's scoped email link. */
    @Transactional
    public RfpProposal submitQuoteRequest(String token, RecordProposalCommand command) {
        RfpCandidate candidate = loadInvitationCandidate(token);
        return submitCandidateQuote(candidate, command);
    }

    private RfpProposal submitCandidateQuote(RfpCandidate candidate, RecordProposalCommand command) {
        ProcurementRfp rfp = procurementPort.findRfpById(candidate.getRfpId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        Event event = eventPort.findEventById(rfp.getEventId())
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
        DeliveryPackage deliveryPackage = commercialPort
            .findPackageByIdAndEventId(rfp.getDeliveryPackageId(), event.getId())
            .orElseThrow(() -> new NoSuchElementException("The package for this quote request was not found."));
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(rfp.getServiceEngagementId(), deliveryPackage.getId())
            .orElseThrow(() -> new NoSuchElementException("The service for this quote request was not found."));
        requireActiveSourcing(deliveryPackage, engagement);
        if ((candidate.getStatus() != RfpCandidateStatus.INVITED
            && candidate.getStatus() != RfpCandidateStatus.DELIVERY_FAILED)
            || (rfp.getStatus() != ProcurementRfpStatus.ISSUED
                && rfp.getStatus() != ProcurementRfpStatus.RESPONSES_RECEIVED)) {
            throw new IllegalStateException("This quote request is no longer accepting responses.");
        }
        if (applicationTime.deadlineHasPassed(rfp.getResponseDeadline(), event)) {
            throw new IllegalStateException("The quote deadline has passed.");
        }
        if (command.amount() == null || command.amount().signum() <= 0
            || isBlank(command.currency()) || !command.currency().trim().matches("[A-Za-z]{3}")
            || isBlank(command.deliverySummary())) {
            throw new IllegalArgumentException("Enter a positive quote amount, three-letter currency, and delivery summary.");
        }
        RfpProposal proposal = new RfpProposal();
        proposal.setRfpId(rfp.getId());
        proposal.setCandidateId(candidate.getId());
        proposal.setProposedAmount(command.amount());
        proposal.setCurrency(command.currency().trim().toUpperCase());
        proposal.setDeliverySummary(command.deliverySummary().trim());
        proposal.setTerms(trimToNull(command.terms()));
        proposal.setValidUntil(command.validUntil());
        RfpProposal saved = procurementPort.saveProposal(proposal);
        candidate.setStatus(RfpCandidateStatus.RESPONDED);
        candidate.setRespondedAt(applicationTime.now());
        procurementPort.saveCandidate(candidate);
        rfp.setStatus(ProcurementRfpStatus.RESPONSES_RECEIVED);
        procurementPort.saveRfp(rfp);
        packageCommercialService.notifySupplierQuoteReceived(
            event, deliveryPackage, engagement, candidate.getProviderName());
        return saved;
    }

    /** Declines a quote request through its scoped supplier link. */
    @Transactional
    public void declineQuoteRequest(String token, String note) {
        RfpCandidate candidate = loadInvitationCandidate(token);
        declineCandidateQuote(candidate, note);
    }

    private void declineCandidateQuote(RfpCandidate candidate, String note) {
        ProcurementRfp rfp = procurementPort.findRfpById(candidate.getRfpId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        DeliveryPackage deliveryPackage = commercialPort.findPackageByIdAndEventId(rfp.getDeliveryPackageId(), rfp.getEventId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        requireActiveSourcing(deliveryPackage, requireEngagement(deliveryPackage.getId(), rfp.getServiceEngagementId()));
        if ((candidate.getStatus() != RfpCandidateStatus.INVITED
            && candidate.getStatus() != RfpCandidateStatus.DELIVERY_FAILED)
            || (rfp.getStatus() != ProcurementRfpStatus.ISSUED
                && rfp.getStatus() != ProcurementRfpStatus.RESPONSES_RECEIVED)) {
            throw new IllegalStateException("This quote request is no longer accepting responses.");
        }
        Event event = eventPort.findEventById(rfp.getEventId())
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
        if (applicationTime.deadlineHasPassed(rfp.getResponseDeadline(), event)) {
            throw new IllegalStateException("The quote deadline has passed.");
        }
        candidate.setStatus(RfpCandidateStatus.DECLINED);
        candidate.setRespondedAt(applicationTime.now());
        candidate.setResponseNote(trimToNull(note));
        procurementPort.saveCandidate(candidate);
    }

    /** Connects an existing emailed invitation to one authenticated supplier account. */
    @Transactional
    public void claimQuoteRequest(String token, UUID supplierOrganizationId,
                                  String businessEmail, String businessName) {
        RfpCandidate candidate = loadInvitationCandidate(token);
        String recipient = candidate.getContactEmail();
        if (recipient == null || !(recipient.equalsIgnoreCase(tenantContext.getUserEmail())
            || recipient.equalsIgnoreCase(businessEmail))) {
            throw new IllegalStateException(
                "This invitation was sent to a different email. Use the invited account or business contact.");
        }
        if (candidate.getSupplierOrganizationId() != null
            && !candidate.getSupplierOrganizationId().equals(supplierOrganizationId)) {
            throw new IllegalStateException("This request is connected to another supplier account.");
        }
        candidate.setSupplierOrganizationId(supplierOrganizationId);
        procurementPort.saveCandidate(candidate);

        // An invitation link proves access to this recipient. The matching business name
        // keeps a shared contact mailbox from connecting unrelated suppliers.
        if (!isBlank(businessName)
            && candidate.getProviderName().trim().equalsIgnoreCase(businessName.trim())) {
            procurementPort.findUnclaimedInvitationsByContact(recipient, candidate.getProviderName())
                .forEach(other -> {
                    other.setSupplierOrganizationId(supplierOrganizationId);
                    procurementPort.saveCandidate(other);
                });
        }
    }

    @Transactional(readOnly = true)
    public List<SupplierQuoteRequestSummary> getSupplierQuoteRequests(UUID supplierOrganizationId) {
        return procurementPort.findCandidatesBySupplierOrganizationId(supplierOrganizationId).stream()
            .map(candidate -> {
                ProcurementRfp rfp = procurementPort.findRfpById(candidate.getRfpId())
                    .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
                Event event = eventPort.findEventById(rfp.getEventId())
                    .orElseThrow(() -> new NoSuchElementException("Event not found."));
                return new SupplierQuoteRequestSummary(candidate.getId(), event.getId(), event.getName(),
                    event.getStartDate(),
                    rfp.getTitle(), rfp.getResponseDeadline(), candidate.getStatus().name(),
                    candidate.getInvitedAt(), event.getTimezone(),
                    applicationTime.hasValidEventTimezone(event),
                    responseDeadlineState(rfp.getResponseDeadline(), event,
                        rfp.getStatus() == ProcurementRfpStatus.ISSUED
                            || rfp.getStatus() == ProcurementRfpStatus.RESPONSES_RECEIVED));
            }).toList();
    }

    private String responseDeadlineState(LocalDate deadline, Event event, boolean active) {
        if (deadline == null) return "NO_DEADLINE";
        LocalDate eventToday = applicationTime.todayForEventIfKnown(event).orElse(null);
        if (eventToday == null) return active ? "EVENT_TIMEZONE_REQUIRED" : "NOT_EVALUATED";
        return deadline.isBefore(eventToday) ? "OVERDUE" : "OPEN";
    }

    @Transactional(readOnly = true)
    public PublicQuoteRequest getSupplierQuoteRequest(UUID candidateId, UUID supplierOrganizationId) {
        return toPublicQuoteRequest(requireSupplierCandidate(candidateId, supplierOrganizationId));
    }

    @Transactional
    public RfpProposal submitSupplierQuoteRequest(
        UUID candidateId, UUID supplierOrganizationId, RecordProposalCommand command
    ) {
        return submitCandidateQuote(requireSupplierCandidate(candidateId, supplierOrganizationId), command);
    }

    @Transactional
    public void declineSupplierQuoteRequest(UUID candidateId, UUID supplierOrganizationId, String note) {
        declineCandidateQuote(requireSupplierCandidate(candidateId, supplierOrganizationId), note);
    }

    private RfpCandidate requireSupplierCandidate(UUID candidateId, UUID supplierOrganizationId) {
        return procurementPort.findCandidateById(candidateId)
            .filter(candidate -> supplierOrganizationId.equals(candidate.getSupplierOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
    }

    private RfpCandidate loadInvitationCandidate(String token) {
        if (isBlank(token)) throw new NoSuchElementException("Quote request not found.");
        RfpCandidate candidate = procurementPort.findCandidateByInvitationTokenHash(hashInvitationToken(token))
            .orElseThrow(() -> new NoSuchElementException("This quote request link is invalid or expired."));
        if (candidate.getInvitationExpiresAt() == null
            || !candidate.getInvitationExpiresAt().isAfter(applicationTime.now())) {
            throw new NoSuchElementException("This quote request link has expired.");
        }
        ProcurementRfp rfp = procurementPort.findRfpById(candidate.getRfpId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        DeliveryPackage deliveryPackage = commercialPort.findPackageByIdAndEventId(
            rfp.getDeliveryPackageId(), rfp.getEventId())
            .orElseThrow(() -> new NoSuchElementException("Quote request not found."));
        requireActiveSourcing(deliveryPackage,
            requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId()));
        return candidate;
    }

    private String newInvitationToken() {
        byte[] bytes = new byte[32];
        INVITATION_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String hashInvitationToken(String token) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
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
        if (candidate.getStatus() != RfpCandidateStatus.INVITED
            && candidate.getStatus() != RfpCandidateStatus.DELIVERY_FAILED) {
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
        candidate.setRespondedAt(applicationTime.now());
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
        if (rfp.getStatus() != ProcurementRfpStatus.RESPONSES_RECEIVED
            && rfp.getStatus() != ProcurementRfpStatus.EVALUATION
            && rfp.getStatus() != ProcurementRfpStatus.RECOMMENDED) {
            throw new IllegalStateException("Receive a supplier proposal before recommending an award.");
        }
        if (proposal.getStatus() == RfpProposalStatus.AWARDED) {
            throw new IllegalStateException("This proposal has already been awarded.");
        }
        if (rfp.getStatus() == ProcurementRfpStatus.RECOMMENDED
            && proposal.getStatus() == RfpProposalStatus.RECOMMENDED) {
            return proposal;
        }
        procurementPort.findProposalsByRfpId(rfpId).stream()
            .filter(item -> item.getStatus() == RfpProposalStatus.RECOMMENDED)
            .forEach(item -> {
                item.setStatus(RfpProposalStatus.UNDER_REVIEW);
                procurementPort.saveProposal(item);
            });
        proposal.setStatus(RfpProposalStatus.RECOMMENDED);
        rfp.setStatus(ProcurementRfpStatus.RECOMMENDED);
        rfp.setRecommendationReturnReason(null);
        rfp.setRecommendationReturnedBy(null);
        rfp.setRecommendationReturnedAt(null);
        procurementPort.saveRfp(rfp);
        RfpProposal saved = procurementPort.saveProposal(proposal);
        recordSupplierQuote(event, rfp, saved);
        ServiceEngagement engagement = requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId());
        packageCommercialService.notifySupplierAwardRequested(event, engagement);
        return saved;
    }

    /** Returns only the internal recommendation; received supplier quotes remain unchanged. */
    @Transactional
    public ProcurementRfp returnRecommendation(String eventIdOrSlug, UUID rfpId, String reason) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        if (rfp.getStatus() != ProcurementRfpStatus.RECOMMENDED) {
            throw new IllegalStateException("This supplier recommendation is no longer awaiting approval. Refresh the service before continuing.");
        }
        if (reason == null || reason.isBlank() || reason.trim().length() > 4000) {
            throw new IllegalArgumentException("Explain the requested revision using no more than 4000 characters.");
        }
        procurementPort.findProposalsByRfpId(rfpId).stream()
            .filter(proposal -> proposal.getStatus() == RfpProposalStatus.RECOMMENDED)
            .forEach(proposal -> {
                proposal.setStatus(RfpProposalStatus.UNDER_REVIEW);
                procurementPort.saveProposal(proposal);
            });
        rfp.setStatus(ProcurementRfpStatus.EVALUATION);
        rfp.setRecommendationReturnReason(reason.trim());
        rfp.setRecommendationReturnedBy(tenantContext.getUserId());
        rfp.setRecommendationReturnedAt(applicationTime.now());
        ProcurementRfp saved = procurementPort.saveRfp(rfp);
        packageCommercialService.notifySupplierAwardDecision(event,
            requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId()), reason.trim());
        return saved;
    }

    /** Awards the recommended proposal and binds the selected vendor to the service engagement. */
    @Transactional
    public RfpProposal award(String eventIdOrSlug, UUID rfpId, UUID proposalId) {
        Event event = requireEvent(eventIdOrSlug);
        ProcurementRfp rfp = requireRfp(event, rfpId);
        RfpProposal proposal = requireProposal(rfpId, proposalId);
        if (rfp.getStatus() != ProcurementRfpStatus.RECOMMENDED) {
            throw new IllegalStateException("A supplier recommendation must be awaiting approval.");
        }
        if (proposal.getStatus() != RfpProposalStatus.RECOMMENDED) {
            throw new IllegalStateException("Recommend the preferred proposal before awarding it.");
        }
        RfpCandidate candidate = procurementPort
            .findCandidateByIdAndRfpId(proposal.getCandidateId(), rfpId)
            .orElseThrow(() -> new NoSuchElementException("RFP vendor not found."));
        procurementPort.findCandidatesByRfpId(rfpId).stream()
            .filter(other -> !other.getId().equals(candidate.getId()))
            .filter(other -> other.getStatus() == RfpCandidateStatus.INVITED
                || other.getStatus() == RfpCandidateStatus.DELIVERY_FAILED)
            .forEach(other -> {
                other.setInvitationTokenHash(null);
                other.setInvitationExpiresAt(null);
                other.setStatus(RfpCandidateStatus.REVOKED);
                procurementPort.saveCandidate(other);
            });
        ServiceEngagement engagement =
            requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId());
        proposal.setStatus(RfpProposalStatus.AWARDED);
        rfp.setStatus(ProcurementRfpStatus.AWARDED);
        rfp.setAwardedAt(applicationTime.now());
        rfp.setAwardApprovedBy(tenantContext.getUserId());
        rfp.setAwardApprovedAt(applicationTime.now());
        engagement.setProviderId(candidate.getProviderId());
        engagement.setSelectedProposalId(proposal.getId());
        engagement.setLifecycleStatus(ServiceEngagementStatus.AWARDED);
        commercialPort.saveEngagement(engagement);
        recordCommitment(event, rfp, proposal);
        packageCommercialService.notifySupplierAwardDecision(event, engagement, null);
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
                applicationTime.todayForEvent(event)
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
                applicationTime.todayForEvent(event)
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
        ProcurementRfp rfp = procurementPort.findRfpByIdAndEventId(rfpId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("RFP not found."));
        requireActiveSourcing(requirePackage(event, rfp.getDeliveryPackageId()),
            requireEngagement(rfp.getDeliveryPackageId(), rfp.getServiceEngagementId()));
        return rfp;
    }

    private boolean isActiveSourcing(DeliveryPackage deliveryPackage, ServiceEngagement engagement) {
        return deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.CANCELLED
            && deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.CLOSED
            && engagement.isActive()
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.CLOSED
            && engagement.getLifecycleStatus() != ServiceEngagementStatus.ACCEPTED
            && engagement.getSourcingRoute() == ServiceSourcingRoute.RFP;
    }

    private void requireActiveSourcing(DeliveryPackage deliveryPackage, ServiceEngagement engagement) {
        if (engagement.getSourcingRoute() != ServiceSourcingRoute.RFP) {
            throw new IllegalStateException("Choose the RFP sourcing route for this service first.");
        }
        if (!isActiveSourcing(deliveryPackage, engagement)) {
            throw new IllegalStateException("This service is archived and its sourcing history is read-only.");
        }
    }

    /** Keeps supplier quote deadlines inside the service and package preparation window. */
    private void validateResponseDeadline(
        Event event,
        DeliveryPackage deliveryPackage,
        ServiceEngagement engagement,
        LocalDate responseDeadline
    ) {
        if (responseDeadline == null) return;
        LocalDate preparationStart = deliveryPackage.getTargetStartDate();
        LocalDate packageReadyBy = deliveryPackage.getTargetEndDate();
        LocalDate eventStart = event.getStartDate();
        LocalDate serviceReadyBy = engagement.getTargetDeliveryDate();
        if (preparationStart == null || packageReadyBy == null || eventStart == null
            || serviceReadyBy == null) {
            throw new IllegalArgumentException(
                "Set the package and service readiness dates before setting a supplier response deadline.");
        }
        LocalDate latestResponseDate = packageReadyBy;
        if (serviceReadyBy.isBefore(latestResponseDate)) {
            latestResponseDate = serviceReadyBy;
        }
        if (responseDeadline.isBefore(preparationStart)
            || responseDeadline.isAfter(latestResponseDate)
            || !responseDeadline.isBefore(eventStart)) {
            throw new IllegalArgumentException(
                "Supplier response deadlines must fall inside the package window and no later than the service ready-by date.");
        }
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

    /** Supplier-safe request projection exposed through the emailed invitation token. */
    public record PublicQuoteRequest(
        String supplierName,
        String eventName,
        LocalDate eventDate,
        String venueAddress,
        String title,
        String scope,
        String evaluationCriteria,
        String preferredCurrency,
        LocalDate responseDeadline,
        String eventTimezone,
        boolean eventTimezoneConfigured,
        String responseDeadlineState,
        String responseStatus,
        boolean canRespond
    ) {}

    public record SupplierQuoteRequestSummary(
        UUID id,
        UUID eventId,
        String eventName,
        LocalDate eventDate,
        String title,
        LocalDate responseDeadline,
        String status,
        Instant invitedAt,
        String eventTimezone,
        boolean eventTimezoneConfigured,
        String responseDeadlineState
    ) {}

    /** Read model for one RFP and its vendor responses. */
    public record RfpView(
        ProcurementRfp rfp,
        List<RfpCandidate> candidates,
        List<RfpProposal> proposals
    ) {}

    /** Read model for the complete event procurement workspace. */
    public record ProcurementWorkspace(
        UUID eventId,
        String eventTimezone,
        LocalDate eventToday,
        List<RfpView> rfps
    ) {}
}
