package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProposalStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ProposalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProposalService {

    private final ProposalRepository proposalRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;

    public record CreateProposalCommand(
        UUID providerId,
        UUID offeringId,
        UUID invitationId,
        String title,
        String proposedScope,
        BigDecimal proposedAmount,
        String currency,
        LocalDate validUntil,
        String terms
    ) {}

    public record UpdateProposalCommand(
        String title,
        String proposedScope,
        BigDecimal proposedAmount,
        String currency,
        LocalDate validUntil,
        String terms
    ) {}

    @Transactional(readOnly = true)
    public List<Proposal> listByServiceRequirement(UUID serviceRequirementId) {
        return proposalRepository.findByServiceRequirementIdOrderByCreatedAtDesc(serviceRequirementId);
    }

    @Transactional
    public Proposal create(UUID serviceRequirementId, CreateProposalCommand cmd) {
        serviceRequirementRepository.findById(serviceRequirementId)
            .orElseThrow(() -> new IllegalArgumentException("Service requirement not found: " + serviceRequirementId));
        Proposal p = new Proposal();
        p.setServiceRequirementId(serviceRequirementId);
        p.setProviderId(cmd.providerId());
        p.setOfferingId(cmd.offeringId());
        p.setInvitationId(cmd.invitationId());
        p.setTitle(cmd.title());
        p.setProposedScope(cmd.proposedScope());
        p.setProposedAmount(cmd.proposedAmount());
        if (cmd.currency() != null && !cmd.currency().isBlank()) p.setCurrency(cmd.currency());
        p.setValidUntil(cmd.validUntil());
        p.setTerms(cmd.terms());
        return proposalRepository.save(p);
    }

    @Transactional
    public Proposal update(UUID proposalId, UpdateProposalCommand cmd) {
        Proposal p = load(proposalId);
        requireEditable(p);
        if (cmd.title() != null && !cmd.title().isBlank()) p.setTitle(cmd.title());
        if (cmd.proposedScope() != null) p.setProposedScope(cmd.proposedScope());
        if (cmd.proposedAmount() != null) p.setProposedAmount(cmd.proposedAmount());
        if (cmd.currency() != null && !cmd.currency().isBlank()) p.setCurrency(cmd.currency());
        if (cmd.validUntil() != null) p.setValidUntil(cmd.validUntil());
        if (cmd.terms() != null) p.setTerms(cmd.terms());
        return proposalRepository.save(p);
    }

    @Transactional
    public Proposal submit(UUID proposalId) {
        Proposal p = load(proposalId);
        if (p.getStatus() != ProposalStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT proposals can be submitted; current: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.SUBMITTED);
        p.setSubmittedAt(Instant.now());
        return proposalRepository.save(p);
    }

    @Transactional
    public Proposal markUnderReview(UUID proposalId) {
        Proposal p = load(proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED) {
            throw new IllegalStateException("Only SUBMITTED proposals can be marked under review; current: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.UNDER_REVIEW);
        return proposalRepository.save(p);
    }

    @Transactional
    public Proposal accept(UUID proposalId, UUID reviewerId, String notes) {
        Proposal p = load(proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED && p.getStatus() != ProposalStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Cannot accept proposal in status: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.ACCEPTED);
        p.setReviewedBy(reviewerId);
        p.setReviewedAt(Instant.now());
        p.setReviewNotes(notes);
        proposalRepository.save(p);

        ServiceRequirement service = serviceRequirementRepository
            .findById(p.getServiceRequirementId())
            .orElseThrow(() -> new IllegalStateException("Service requirement not found: " + p.getServiceRequirementId()));
        service.setAcceptedProposalId(p.getId());
        serviceRequirementRepository.save(service);

        return p;
    }

    @Transactional
    public Proposal reject(UUID proposalId, UUID reviewerId, String notes) {
        Proposal p = load(proposalId);
        if (p.getStatus() != ProposalStatus.SUBMITTED && p.getStatus() != ProposalStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Cannot reject proposal in status: " + p.getStatus());
        }
        p.setStatus(ProposalStatus.REJECTED);
        p.setReviewedBy(reviewerId);
        p.setReviewedAt(Instant.now());
        p.setReviewNotes(notes);
        return proposalRepository.save(p);
    }

    @Transactional
    public Proposal withdraw(UUID proposalId) {
        Proposal p = load(proposalId);
        if (p.getStatus() == ProposalStatus.ACCEPTED) {
            throw new IllegalStateException("Cannot withdraw an accepted proposal");
        }
        p.setStatus(ProposalStatus.WITHDRAWN);
        return proposalRepository.save(p);
    }

    private Proposal load(UUID proposalId) {
        return proposalRepository.findById(proposalId)
            .orElseThrow(() -> new IllegalArgumentException("Proposal not found: " + proposalId));
    }

    private void requireEditable(Proposal p) {
        if (p.getStatus() != ProposalStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT proposals can be edited; current: " + p.getStatus());
        }
    }
}
