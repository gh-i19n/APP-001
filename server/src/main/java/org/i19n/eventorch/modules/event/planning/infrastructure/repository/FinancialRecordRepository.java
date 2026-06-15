package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.FinancialRecordPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.planning.FinancialRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FinancialRecordRepository
    extends JpaRepository<FinancialRecord, UUID>, FinancialRecordPort {

    List<FinancialRecord> findByEventBudgetIdOrderByCreatedAtDesc(UUID eventBudgetId);

    Optional<FinancialRecord> findByProposalIdAndRecordType(
        UUID proposalId,
        FinancialRecordType recordType
    );

    @Override
    default List<FinancialRecord> findFinancialRecords(UUID eventBudgetId) {
        return findByEventBudgetIdOrderByCreatedAtDesc(eventBudgetId);
    }

    @Override
    default Optional<FinancialRecord> findFinancialRecordById(UUID recordId) {
        return findById(recordId);
    }

    @Override
    default Optional<FinancialRecord> findByProposalIdAndType(
        UUID proposalId,
        FinancialRecordType recordType
    ) {
        return findByProposalIdAndRecordType(proposalId, recordType);
    }

    @Override
    default FinancialRecord saveFinancialRecord(FinancialRecord record) {
        return save(record);
    }
}
