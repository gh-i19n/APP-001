package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.planning.FinancialRecord;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FinancialRecordPort {
    List<FinancialRecord> findFinancialRecords(UUID eventBudgetId);

    Optional<FinancialRecord> findFinancialRecordById(UUID recordId);

    Optional<FinancialRecord> findByProposalIdAndType(
        UUID proposalId,
        FinancialRecordType recordType
    );

    FinancialRecord saveFinancialRecord(FinancialRecord record);
}
