package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Closeout read model: loads the event's aggregates and the canonical
 * financial snapshot, then delegates completion evaluation to the
 * CloseoutChecklistEvaluator.
 */
@Service
@RequiredArgsConstructor
public class CloseoutService {

    private final EventService eventService;
    private final TaskPort taskPort;
    private final ApprovalService approvalService;
    private final CloseoutChecklistEvaluator checklistEvaluator;
    private final CoordinationCommercialQueryService coordinationQueryService;

    @Transactional(readOnly = true)
    public CloseoutChecklistEvaluator.ChecklistReport getChecklist(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        var tasks = taskPort
            .findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
                event.getOrganizationId(), event.getId());
        CoordinationCommercialQueryService.Workspace coordination =
            coordinationQueryService.getWorkspace(idOrSlug);
        var position = coordination.commercialPosition();
        long pendingInvoices = coordination.ledgerEntries().stream()
            .filter(entry -> entry.getEntryType()
                == org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType.INVOICE)
            .filter(entry -> entry.getStatus()
                == org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus.PENDING_APPROVAL)
            .count();
        return checklistEvaluator.evaluate(
            event,
            coordination.packages().stream()
                .flatMap(item -> item.deliverables().stream())
                .toList(),
            tasks,
            approvalService.listByEvent(event.getId()),
            position == null ? java.math.BigDecimal.ZERO : position.outstanding(),
            pendingInvoices,
            position == null ? java.math.BigDecimal.ZERO : position.variance(),
            coordination.commercialBudget() == null
                ? null
                : coordination.commercialBudget().getCurrency()
        );
    }
}
