package org.i19n.eventorch.modules.event.planning.domain.enums;

/** Records the authority state of a commercial ledger fact without mutating its amount. */
public enum CommercialLedgerStatus {
    DRAFT,
    PENDING_APPROVAL,
    REJECTED,
    APPROVED,
    POSTED,
    REVERSED
}
