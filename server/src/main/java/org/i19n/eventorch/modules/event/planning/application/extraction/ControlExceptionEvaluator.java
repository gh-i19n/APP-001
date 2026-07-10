package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Canonical exceptions engine for the Control stage: once the plan is
 * baselined, this is the single owner of "what deviates from baseline" —
 * overdue and blocked work, services flagged at risk, stalled client
 * approvals, and budget overcommitment. Callers pass pre-loaded aggregates;
 * budget totals must come from FinancialControlService's snapshot (the
 * variance owner) — this component never recomputes financial math.
 */
@Component
public class ControlExceptionEvaluator {

    /** Overcommitment beyond this share of the allocation is critical. */
    private static final BigDecimal CRITICAL_VARIANCE_RATIO = new BigDecimal("0.05");

    public enum Severity { CRITICAL, WARNING }

    public record ControlException(
        String type,
        Severity severity,
        String title,
        String detail,
        String entityType,
        UUID entityId,
        UUID serviceId,
        LocalDate dueDate
    ) {}

    public record ControlExceptionReport(
        List<ControlException> exceptions,
        int criticalCount,
        int warningCount
    ) {}

    public record FinancialTotals(
        BigDecimal allocatedTotal,
        BigDecimal committedTotal,
        BigDecimal variance,
        String currency
    ) {}

    public ControlExceptionReport evaluate(
        LocalDate today,
        List<ServiceRequirement> services,
        List<ServiceTask> tasks,
        List<WorkItem> adHocWorkItems,
        List<Approval> approvals,
        FinancialTotals financials
    ) {
        List<ControlException> exceptions = new ArrayList<>();
        Map<UUID, String> serviceNames = safe(services).stream()
            .collect(Collectors.toMap(ServiceRequirement::getId,
                ServiceRequirement::getServiceName, (a, b) -> a));

        collectTaskExceptions(exceptions, safe(tasks), serviceNames, today);
        collectWorkItemExceptions(exceptions, safe(adHocWorkItems), today);
        collectServiceExceptions(exceptions, safe(services));
        collectApprovalExceptions(exceptions, safe(approvals), today);
        collectBudgetVariance(exceptions, financials);

        exceptions.sort(java.util.Comparator
            .comparing(ControlException::severity)
            .thenComparing(ControlException::dueDate,
                java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())));
        int critical = (int) exceptions.stream()
            .filter(e -> e.severity() == Severity.CRITICAL).count();
        return new ControlExceptionReport(
            exceptions, critical, exceptions.size() - critical);
    }

    private void collectTaskExceptions(
        List<ControlException> out,
        List<ServiceTask> tasks,
        Map<UUID, String> serviceNames,
        LocalDate today
    ) {
        for (ServiceTask task : tasks) {
            if ("COMPLETED".equalsIgnoreCase(task.getStatus())) continue;
            String serviceName = serviceNames.get(task.getServiceRequirementId());
            String scope = serviceName == null ? "" : " · " + serviceName;
            if (task.getBlockedReason() != null && !task.getBlockedReason().isBlank()) {
                out.add(new ControlException(
                    "BLOCKED_TASK", Severity.CRITICAL,
                    "Blocked task: " + task.getTitle(),
                    task.getBlockedReason().trim() + scope,
                    "SERVICE_TASK", task.getId(),
                    task.getServiceRequirementId(), task.getDueDate()
                ));
                continue;
            }
            if (task.getDueDate() != null && task.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "OVERDUE_TASK", overdueSeverity(task.getPriority()),
                    "Overdue task: " + task.getTitle(),
                    "Due " + task.getDueDate() + scope,
                    "SERVICE_TASK", task.getId(),
                    task.getServiceRequirementId(), task.getDueDate()
                ));
            }
        }
    }

    private void collectWorkItemExceptions(
        List<ControlException> out,
        List<WorkItem> items,
        LocalDate today
    ) {
        for (WorkItem item : items) {
            if ("DONE".equalsIgnoreCase(item.getStatus())) continue;
            if ("BLOCKED".equalsIgnoreCase(item.getStatus())) {
                out.add(new ControlException(
                    "BLOCKED_WORK_ITEM", Severity.CRITICAL,
                    "Blocked work item: " + item.getTitle(),
                    item.getDescription() == null ? "Marked blocked." : item.getDescription(),
                    "WORK_ITEM", item.getId(), null, item.getDueDate()
                ));
                continue;
            }
            if (item.getDueDate() != null && item.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "OVERDUE_WORK_ITEM", overdueSeverity(item.getPriority()),
                    "Overdue work item: " + item.getTitle(),
                    "Due " + item.getDueDate(),
                    "WORK_ITEM", item.getId(), null, item.getDueDate()
                ));
            }
        }
    }

    private void collectServiceExceptions(
        List<ControlException> out,
        List<ServiceRequirement> services
    ) {
        for (ServiceRequirement service : services) {
            if (service.getLifecycleStatus() == ServiceRequirementLifecycle.AT_RISK) {
                out.add(new ControlException(
                    "SERVICE_AT_RISK", Severity.CRITICAL,
                    "Service at risk: " + service.getServiceName(),
                    service.getRiskIfMissing() != null
                        ? service.getRiskIfMissing()
                        : "The service owner flagged this service as at risk.",
                    "SERVICE_REQUIREMENT", service.getId(), service.getId(), null
                ));
            }
        }
    }

    private void collectApprovalExceptions(
        List<ControlException> out,
        List<Approval> approvals,
        LocalDate today
    ) {
        for (Approval approval : approvals) {
            if (approval.getStatus() == ApprovalStatus.EXPIRED
                || (approval.isPending() && approval.isExpired())) {
                out.add(new ControlException(
                    "APPROVAL_EXPIRED", Severity.WARNING,
                    "Approval expired: " + approval.getTitle(),
                    recipientDetail(approval, "The approval link expired without a decision."),
                    "APPROVAL", approval.getId(), null, approval.getDueDate()
                ));
                continue;
            }
            if (approval.isPending()
                && approval.getDueDate() != null
                && approval.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "APPROVAL_OVERDUE", Severity.WARNING,
                    "Approval overdue: " + approval.getTitle(),
                    recipientDetail(approval, "No decision by " + approval.getDueDate() + "."),
                    "APPROVAL", approval.getId(), null, approval.getDueDate()
                ));
            }
        }
    }

    private void collectBudgetVariance(
        List<ControlException> out,
        FinancialTotals financials
    ) {
        if (financials == null || financials.variance() == null) return;
        BigDecimal variance = financials.variance();
        if (variance.signum() <= 0) return;
        BigDecimal allocated = financials.allocatedTotal() == null
            ? BigDecimal.ZERO
            : financials.allocatedTotal();
        boolean critical = allocated.signum() > 0
            && variance.divide(allocated, 4, RoundingMode.HALF_UP)
                .compareTo(CRITICAL_VARIANCE_RATIO) >= 0;
        String currency = financials.currency() == null ? "" : financials.currency() + " ";
        out.add(new ControlException(
            "BUDGET_VARIANCE",
            critical ? Severity.CRITICAL : Severity.WARNING,
            "Budget overcommitted by " + currency + variance.stripTrailingZeros().toPlainString(),
            "Committed " + currency + safeAmount(financials.committedTotal())
                + " against " + currency + safeAmount(allocated) + " allocated.",
            "BUDGET", null, null, null
        ));
    }

    private Severity overdueSeverity(String priority) {
        return "CRITICAL".equalsIgnoreCase(priority) || "HIGH".equalsIgnoreCase(priority)
            ? Severity.CRITICAL
            : Severity.WARNING;
    }

    private String recipientDetail(Approval approval, String fallback) {
        return approval.getRecipientName() == null
            ? fallback
            : fallback + " Awaiting " + approval.getRecipientName() + ".";
    }

    private String safeAmount(BigDecimal amount) {
        return amount == null ? "0" : amount.stripTrailingZeros().toPlainString();
    }

    private <T> List<T> safe(List<T> list) {
        return list == null ? List.of() : list;
    }
}
