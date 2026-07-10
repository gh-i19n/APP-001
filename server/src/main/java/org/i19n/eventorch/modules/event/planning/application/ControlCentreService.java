package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.PlanningDashboardSnapshotPort;
import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Control Centre read model: loads the event's planning aggregates and the
 * canonical financial snapshot, then delegates exception detection to the
 * ControlExceptionEvaluator. Feeds both the Control Centre view and the
 * Overview attention block.
 */
@Service
@RequiredArgsConstructor
public class ControlCentreService {

    private final EventService eventService;
    private final PlanningDashboardSnapshotPort snapshotPort;
    private final WorkItemPort workItemPort;
    private final FinancialControlService financialControlService;
    private final ControlExceptionEvaluator exceptionEvaluator;

    public record ControlCentreData(
        ControlExceptionEvaluator.ControlExceptionReport report,
        ControlExceptionEvaluator.FinancialTotals financials
    ) {}

    @Transactional(readOnly = true)
    public ControlCentreData getControlCentre(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        PlanningDashboardSnapshotPort.SnapshotData data =
            snapshotPort.findByEventId(event.getId()).orElse(null);
        List<WorkItem> adHocItems = workItemPort.findByOrganizationIdAndEventIdAndContextType(
            event.getOrganizationId(),
            event.getId(),
            EventCollaborationService.AD_HOC
        );
        FinancialControlService.FinancialSnapshot financialSnapshot =
            financialControlService.getSnapshot(idOrSlug);
        ControlExceptionEvaluator.FinancialTotals totals =
            new ControlExceptionEvaluator.FinancialTotals(
                financialSnapshot.allocatedTotal(),
                financialSnapshot.committedTotal(),
                financialSnapshot.variance(),
                financialSnapshot.currency()
            );

        ControlExceptionEvaluator.ControlExceptionReport report = exceptionEvaluator.evaluate(
            LocalDate.now(),
            data == null ? List.of() : data.services(),
            data == null ? List.of() : data.tasks(),
            adHocItems,
            data == null ? List.of() : data.approvals(),
            totals
        );
        return new ControlCentreData(report, totals);
    }
}
