package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApprovalRepository extends JpaRepository<Approval, UUID> {

    List<Approval> findByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<Approval> findByRecipientContactIdOrderByCreatedAtDesc(UUID recipientContactId);

    boolean existsByEventIdAndSubjectTypeAndStatus(UUID eventId, ApprovalSubjectType subjectType, ApprovalStatus status);
}
