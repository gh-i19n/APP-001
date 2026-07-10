package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningDashboardSnapshotPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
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
    private final PlanningDashboardSnapshotPort snapshotPort;
    private final WorkItemPort workItemPort;
    private final FinancialControlService financialControlService;
    private final CloseoutChecklistEvaluator checklistEvaluator;

    @Transactional(readOnly = true)
    public CloseoutChecklistEvaluator.ChecklistReport getChecklist(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        PlanningDashboardSnapshotPort.SnapshotData data =
            snapshotPort.findByEventId(event.getId()).orElse(null);
        var workItems = workItemPort
            .findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
                event.getOrganizationId(), event.getId());
        FinancialControlService.FinancialSnapshot financials =
            financialControlService.getSnapshot(idOrSlug);
        return checklistEvaluator.evaluate(
            event,
            data == null ? List.of() : data.tasks(),
            workItems,
            data == null ? List.of() : data.approvals(),
            financials.outstandingTotal(),
            financials.variance(),
            financials.currency()
        );
    }
}
