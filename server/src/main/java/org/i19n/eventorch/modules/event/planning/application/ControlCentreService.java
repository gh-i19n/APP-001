package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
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
    private final TaskPort taskPort;
    private final ApprovalService approvalService;
    private final ControlExceptionEvaluator exceptionEvaluator;
    private final CoordinationCommercialQueryService coordinationQueryService;

    public record ControlCentreData(
        ControlExceptionEvaluator.ControlExceptionReport report,
        ControlExceptionEvaluator.FinancialTotals financials
    ) {}

    @Transactional(readOnly = true)
    public ControlCentreData getControlCentre(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        List<Task> adHocItems = taskPort.findByOrganizationIdAndEventIdAndContextType(
            event.getOrganizationId(),
            event.getId(),
            EventCollaborationService.AD_HOC
        );
        CoordinationCommercialQueryService.Workspace coordination =
            coordinationQueryService.getWorkspace(idOrSlug);
        var position = coordination.commercialPosition();
        ControlExceptionEvaluator.FinancialTotals totals =
            new ControlExceptionEvaluator.FinancialTotals(
                position == null ? java.math.BigDecimal.ZERO : position.allocated(),
                position == null ? java.math.BigDecimal.ZERO : position.committed(),
                position == null ? java.math.BigDecimal.ZERO : position.variance(),
                coordination.commercialBudget() == null
                    ? null
                    : coordination.commercialBudget().getCurrency()
            );

        ControlExceptionEvaluator.ControlExceptionReport report = exceptionEvaluator.evaluate(
            LocalDate.now(),
            coordination.packages().stream()
                .map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.deliverables().stream())
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.tasks().stream())
                .toList(),
            adHocItems,
            approvalService.listByEvent(event.getId()),
            totals
        );
        return new ControlCentreData(report, totals);
    }
}
