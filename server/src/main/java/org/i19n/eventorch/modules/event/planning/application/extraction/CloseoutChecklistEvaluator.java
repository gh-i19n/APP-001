package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/**
 * Canonical Completion Checklist for the Closeout stage: the single owner of
 * "what must be true before this event can be closed". Callers pass
 * pre-loaded aggregates; financial totals come from the package-commercial
 * calculator (the variance owner) — this component never recomputes money.
 */
@Component
public class CloseoutChecklistEvaluator {

    public record ChecklistItem(
        String id,
        String label,
        boolean complete,
        String detail,
        String route
    ) {}

    public record ChecklistReport(
        List<ChecklistItem> items,
        int completedCount,
        int totalCount
    ) {}

    public ChecklistReport evaluate(
        Event event,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<Approval> approvals,
        BigDecimal outstandingTotal,
        long pendingInvoiceCount,
        BigDecimal variance,
        String currency
    ) {
        String base = "/events/" + event.getId();

        boolean stagesClosed =
            event.getStageStatus(EventStage.CONTROL) == StageStatus.COMPLETE
                && event.getStageStatus(EventStage.CULMINATION) == StageStatus.COMPLETE;
        long openDeliverables = safe(deliverables).stream()
            .filter(deliverable -> deliverable.getStatus() != PackageDeliverableStatus.ACCEPTED
                && deliverable.getStatus() != PackageDeliverableStatus.WAIVED)
            .count();
        long openWork = safe(tasks).stream()
            .filter(item -> !"DONE".equalsIgnoreCase(item.getStatus()))
            .count();
        long pendingApprovals = safe(approvals).stream()
            .filter(Approval::isPending)
            .count();
        boolean invoicesSettled = (outstandingTotal == null
            || outstandingTotal.signum() <= 0) && pendingInvoiceCount == 0;
        boolean withinAllocation = variance == null || variance.signum() <= 0;
        String money = currency == null ? "" : currency + " ";

        List<ChecklistItem> items = List.of(
            new ChecklistItem(
                "STAGES_CLOSED",
                "Control and Culmination completed",
                stagesClosed,
                stagesClosed
                    ? "Both delivery stages passed their gates."
                    : "Complete the Control and Culmination stage gates first.",
                base + "/overview"
            ),
            new ChecklistItem(
                "PACKAGE_OUTPUTS_COMPLETE",
                "Package outputs accepted",
                openDeliverables == 0,
                openDeliverables == 0
                    ? "Every package output is accepted or waived."
                    : openDeliverables + " package output(s) still need acceptance.",
                base + "/coordination/services"
            ),
            new ChecklistItem(
                "TASKS_COMPLETE",
                "Tasks closed",
                openWork == 0,
                openWork == 0
                    ? "No open tasks remain."
                    : openWork + " task(s) still open.",
                base + "/my-work"
            ),
            new ChecklistItem(
                "APPROVALS_DECIDED",
                "Approvals decided",
                pendingApprovals == 0,
                pendingApprovals == 0
                    ? "No approval is awaiting a client decision."
                    : pendingApprovals + " approval(s) still awaiting a decision.",
                base + "/control/approvals"
            ),
            new ChecklistItem(
                "INVOICES_SETTLED",
                "Invoices settled",
                invoicesSettled,
                invoicesSettled
                    ? "Nothing is outstanding — invoices are matched and paid."
                    : pendingInvoiceCount > 0
                        ? pendingInvoiceCount + " invoice(s) still need planner matching."
                        : money + plain(outstandingTotal) + " invoiced but not yet paid.",
                base + "/closeout/reconciliation"
            ),
            new ChecklistItem(
                "SPEND_WITHIN_ALLOCATION",
                "Final cost within package budgets",
                withinAllocation,
                withinAllocation
                    ? "Final package forecasts are within their approved budgets."
                    : "Final package forecasts exceed their approved budgets by "
                        + money + plain(variance) + ".",
                base + "/closeout/reconciliation"
            )
        );

        int completed = (int) items.stream().filter(ChecklistItem::complete).count();
        return new ChecklistReport(items, completed, items.size());
    }

    /** Preserves the existing evaluator contract for callers without ledger detail. */
    public ChecklistReport evaluate(
        Event event,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<Approval> approvals,
        BigDecimal outstandingTotal,
        BigDecimal variance,
        String currency
    ) {
        return evaluate(
            event, deliverables, tasks, approvals, outstandingTotal, 0, variance, currency);
    }

    private String plain(BigDecimal amount) {
        return amount == null ? "0" : amount.stripTrailingZeros().toPlainString();
    }

    private <T> List<T> safe(List<T> list) {
        return list == null ? List.of() : list;
    }
}
