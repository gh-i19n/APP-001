package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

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
    private final FinancialControlService financialControlService;
    private final CloseoutChecklistEvaluator checklistEvaluator;
    private final CoordinationCommercialQueryService coordinationQueryService;

    @Transactional(readOnly = true)
    public CloseoutChecklistEvaluator.ChecklistReport getChecklist(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        var tasks = taskPort
            .findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
                event.getOrganizationId(), event.getId());
        FinancialControlService.FinancialSnapshot financials =
            financialControlService.getSnapshot(idOrSlug);
        CoordinationCommercialQueryService.Workspace coordination =
            coordinationQueryService.getWorkspace(idOrSlug);
        return checklistEvaluator.evaluate(
            event,
            coordination.packages().stream()
                .flatMap(item -> item.deliverables().stream())
                .toList(),
            tasks,
            approvalService.listByEvent(event.getId()),
            financials.outstandingTotal(),
            financials.variance(),
            financials.currency()
        );
    }
}
