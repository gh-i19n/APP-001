package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.ApprovalRecipient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApprovalRecipientRepository extends JpaRepository<ApprovalRecipient, UUID> {

    List<ApprovalRecipient> findByApprovalIdOrderByCreatedAtAsc(UUID approvalId);

    Optional<ApprovalRecipient> findByApprovalIdAndContactId(UUID approvalId, UUID contactId);

    boolean existsByApprovalIdAndContactId(UUID approvalId, UUID contactId);

    void deleteByApprovalIdAndContactId(UUID approvalId, UUID contactId);
}
