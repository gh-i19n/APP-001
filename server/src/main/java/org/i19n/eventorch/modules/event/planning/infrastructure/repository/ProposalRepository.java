package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ProposalPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProposalRepository extends JpaRepository<Proposal, UUID>, ProposalPort {

    @Override
    default Optional<Proposal> findProposalById(UUID proposalId) {
        return findById(proposalId);
    }

    @Override
    default Proposal saveProposal(Proposal proposal) {
        return save(proposal);
    }

    @Override
    List<Proposal> findByServiceRequirementIdOrderByCreatedAtDesc(UUID serviceRequirementId);

    @Override
    List<Proposal> findByProviderIdOrderByCreatedAtDesc(UUID providerId);

    @Override
    Optional<Proposal> findByInvitationId(UUID invitationId);
}
