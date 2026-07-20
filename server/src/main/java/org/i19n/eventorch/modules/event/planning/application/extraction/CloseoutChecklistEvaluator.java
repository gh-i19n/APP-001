package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/**
 * Canonical Completion Checklist for the Closeout stage: the single owner of
 * "what must be true before this event can be closed". Callers pass
 * pre-loaded aggregates; financial totals come from FinancialControlService's
 * snapshot (the variance owner) — this component never recomputes money.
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
        List<ServiceTask> tasks,
        List<WorkItem> workItems,
        List<Approval> approvals,
        BigDecimal outstandingTotal,
        BigDecimal variance,
        String currency
    ) {
        String base = "/events/" + event.getId();

        boolean stagesClosed =
            event.getStageStatus(EventStage.CONTROL) == StageStatus.COMPLETE
                && event.getStageStatus(EventStage.CULMINATION) == StageStatus.COMPLETE;
        long openTasks = safe(tasks).stream()
            .filter(task -> !"COMPLETED".equalsIgnoreCase(task.getStatus()))
            .count();
        long openWork = safe(workItems).stream()
            .filter(item -> !"DONE".equalsIgnoreCase(item.getStatus()))
            .count();
        long pendingApprovals = safe(approvals).stream()
            .filter(Approval::isPending)
            .count();
        boolean invoicesSettled = outstandingTotal == null
            || outstandingTotal.signum() <= 0;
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
                "SERVICE_TASKS_COMPLETE",
                "Service tasks completed",
                openTasks == 0,
                openTasks == 0
                    ? "Every service task is completed."
                    : openTasks + " task(s) still open across services.",
                base + "/coordination/services"
            ),
            new ChecklistItem(
                "WORK_ITEMS_COMPLETE",
                "Work items closed",
                openWork == 0,
                openWork == 0
                    ? "No open work items remain."
                    : openWork + " work item(s) still open.",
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
                    ? "Nothing is outstanding — invoiced amounts are paid."
                    : money + plain(outstandingTotal) + " invoiced but not yet paid.",
                base + "/closeout/reconciliation"
            ),
            new ChecklistItem(
                "SPEND_WITHIN_ALLOCATION",
                "Spend within allocation",
                withinAllocation,
                withinAllocation
                    ? "Committed spend is within the allocated budget."
                    : "Committed spend exceeds the allocation by "
                        + money + plain(variance) + ".",
                base + "/closeout/reconciliation"
            )
        );

        int completed = (int) items.stream().filter(ChecklistItem::complete).count();
        return new ChecklistReport(items, completed, items.size());
    }

    private String plain(BigDecimal amount) {
        return amount == null ? "0" : amount.stripTrailingZeros().toPlainString();
    }

    private <T> List<T> safe(List<T> list) {
        return list == null ? List.of() : list;
    }
}
