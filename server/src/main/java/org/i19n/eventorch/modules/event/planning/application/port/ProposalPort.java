package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProposalPort {
    List<Proposal> findByServiceRequirementIdOrderByCreatedAtDesc(UUID serviceRequirementId);

    List<Proposal> findByProviderIdOrderByCreatedAtDesc(UUID providerId);

    Optional<Proposal> findByInvitationId(UUID invitationId);

    Optional<Proposal> findProposalById(UUID proposalId);

    Proposal saveProposal(Proposal proposal);
}
