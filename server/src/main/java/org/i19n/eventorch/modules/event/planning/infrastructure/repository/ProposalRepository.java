package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProposalRepository extends JpaRepository<Proposal, UUID> {

    List<Proposal> findByServiceRequirementIdOrderByCreatedAtDesc(UUID serviceRequirementId);

    List<Proposal> findByProviderIdOrderByCreatedAtDesc(UUID providerId);
}
