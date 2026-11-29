package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DirectBookingStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Autowired;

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
 * budget totals must come from the package-commercial calculator (the
 * variance owner) — this component never recomputes financial math.
 */
@Component
public class ControlExceptionEvaluator {

    private final ApplicationTime applicationTime;

    @Autowired
    public ControlExceptionEvaluator(ApplicationTime applicationTime) {
        this.applicationTime = applicationTime;
    }

    /** Keeps the evaluator's lightweight direct-construction seam for non-Spring callers. */
    public ControlExceptionEvaluator() {
        this(ApplicationTime.systemUtc());
    }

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
        List<DeliveryPackage> packages,
        List<PackageDeliverable> deliverables,
        List<Task> packageTasks,
        List<Task> adHocTasks,
        List<Approval> approvals,
        FinancialTotals financials
    ) {
        return evaluate(today, packages, List.of(), deliverables, packageTasks,
            adHocTasks, approvals, financials);
    }

    /** Evaluates the same package service commitments used in Coordination condition. */
    public ControlExceptionReport evaluate(
        LocalDate today,
        List<DeliveryPackage> packages,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<Task> packageTasks,
        List<Task> adHocTasks,
        List<Approval> approvals,
        FinancialTotals financials
    ) {
        return evaluate(today, packages, engagements, deliverables, packageTasks,
            List.of(), adHocTasks, approvals, financials);
    }

    /** Includes overdue package decisions with the same condition rules used by the workspace. */
    public ControlExceptionReport evaluate(
        LocalDate today,
        List<DeliveryPackage> packages,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<Task> packageTasks,
        List<PackageDecision> decisions,
        List<Task> adHocTasks,
        List<Approval> approvals,
        FinancialTotals financials
    ) {
        List<ControlException> exceptions = new ArrayList<>();
        Map<UUID, String> packageNames = safe(packages).stream()
            .collect(Collectors.toMap(DeliveryPackage::getId,
                DeliveryPackage::getName, (a, b) -> a));

        collectServiceExceptions(exceptions, safe(engagements), packageNames, today);
        collectTaskExceptions(exceptions, safe(packageTasks), packageNames, today);
        collectDeliverableExceptions(exceptions, safe(deliverables), packageNames, today);
        collectDecisionExceptions(exceptions, safe(decisions), packageNames, today);
        collectTaskExceptions(exceptions, safe(adHocTasks), today);
        collectPackageExceptions(exceptions, safe(packages));
        collectApprovalExceptions(exceptions, safe(approvals), today);
        collectBudgetVariance(exceptions, financials);

        return report(exceptions);
    }

    private void collectDecisionExceptions(
        List<ControlException> out,
        List<PackageDecision> decisions,
        Map<UUID, String> packageNames,
        LocalDate today
    ) {
        for (PackageDecision decision : decisions) {
            if (decision.getStatus() != PackageDecisionStatus.OPEN
                || today == null
                || decision.getDueDate() == null
                || !decision.getDueDate().isBefore(today)) continue;
            String packageName = packageNames.get(decision.getDeliveryPackageId());
            String scope = packageName == null ? "" : " · " + packageName;
            out.add(new ControlException(
                "OVERDUE_PACKAGE_DECISION", Severity.WARNING,
                "Package decision overdue: " + decision.getTitle(),
                "Decision due " + decision.getDueDate() + scope,
                "PACKAGE_DECISION", decision.getId(), decision.getDeliveryPackageId(),
                decision.getDueDate()
            ));
        }
    }

    /** Flags a failed booking or an uncommitted supplier after its due date. */
    private void collectServiceExceptions(
        List<ControlException> out,
        List<ServiceEngagement> engagements,
        Map<UUID, String> packageNames,
        LocalDate today
    ) {
        for (ServiceEngagement service : engagements) {
            ServiceEngagementStatus status = service.getLifecycleStatus();
            if (status == ServiceEngagementStatus.CANCELLED) continue;
            boolean rejectedBooking = service.getDirectBookingStatus()
                == DirectBookingStatus.REJECTED
                && !PackageConditionEvaluator.hasConfirmedArrangement(status);
            boolean overdueCommitment = !PackageConditionEvaluator.hasConfirmedArrangement(status)
                && today != null
                && service.getTargetDeliveryDate() != null
                && service.getTargetDeliveryDate().isBefore(today);
            if (!rejectedBooking && !overdueCommitment) continue;
            String packageName = packageNames.get(service.getDeliveryPackageId());
            String scope = packageName == null ? "" : " · " + packageName;
            String detail = rejectedBooking
                ? (service.getDirectBookingDecisionReason() == null
                    || service.getDirectBookingDecisionReason().isBlank()
                    ? "The direct booking was rejected. Confirm another provider arrangement."
                    : service.getDirectBookingDecisionReason().trim())
                : "Provider terms were not confirmed by " + service.getTargetDeliveryDate() + ".";
            out.add(new ControlException(
                rejectedBooking ? "SERVICE_ARRANGEMENT_REJECTED" : "SERVICE_COMMITMENT_OVERDUE",
                Severity.WARNING,
                rejectedBooking
                    ? "Provider arrangement rejected: " + service.getName()
                    : "Provider terms overdue: " + service.getName(),
                detail + scope,
                "SERVICE_ENGAGEMENT",
                service.getId(),
                service.getDeliveryPackageId(),
                service.getTargetDeliveryDate()
            ));
        }
    }

    /** Normalizes ordering and counts after other Control detectors add exceptions. */
    public ControlExceptionReport report(List<ControlException> detected) {
        List<ControlException> exceptions = new ArrayList<>(safe(detected));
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
        List<Task> tasks,
        Map<UUID, String> packageNames,
        LocalDate today
    ) {
        for (Task task : tasks) {
            if ("DONE".equalsIgnoreCase(task.getStatus())) continue;
            String packageName = packageNames.get(task.getParentContextId());
            String scope = packageName == null ? "" : " · " + packageName;
            if ("BLOCKED".equalsIgnoreCase(task.getStatus())) {
                out.add(new ControlException(
                    "BLOCKED_TASK", Severity.CRITICAL,
                    "Blocked task: " + task.getTitle(),
                    (task.getBlockedReason() == null || task.getBlockedReason().isBlank()
                        ? "Marked blocked."
                        : task.getBlockedReason().trim()) + scope,
                    "PACKAGE_TASK", task.getId(),
                    task.getParentContextId(), task.getDueDate()
                ));
                continue;
            }
            if (today != null && task.getDueDate() != null && task.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "OVERDUE_TASK", overdueSeverity(task.getPriority()),
                    "Overdue task: " + task.getTitle(),
                    "Due " + task.getDueDate() + scope,
                    "PACKAGE_TASK", task.getId(),
                    task.getParentContextId(), task.getDueDate()
                ));
            }
        }
    }

    /** Finds package outputs that are blocked or overdue before acceptance. */
    private void collectDeliverableExceptions(
        List<ControlException> out,
        List<PackageDeliverable> deliverables,
        Map<UUID, String> packageNames,
        LocalDate today
    ) {
        for (PackageDeliverable deliverable : deliverables) {
            if (deliverable.getStatus() == PackageDeliverableStatus.ACCEPTED
                || deliverable.getStatus() == PackageDeliverableStatus.WAIVED) continue;
            String packageName = packageNames.get(deliverable.getDeliveryPackageId());
            String scope = packageName == null ? "" : " · " + packageName;
            if (today != null && deliverable.getDueDate() != null && deliverable.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "OVERDUE_DELIVERABLE", Severity.CRITICAL,
                    "Overdue deliverable: " + deliverable.getName(),
                    "Due " + deliverable.getDueDate() + scope,
                    "PACKAGE_DELIVERABLE", deliverable.getId(),
                    deliverable.getDeliveryPackageId(), deliverable.getDueDate()
                ));
            }
        }
    }

    private void collectTaskExceptions(
        List<ControlException> out,
        List<Task> items,
        LocalDate today
    ) {
        for (Task item : items) {
            if ("DONE".equalsIgnoreCase(item.getStatus())) continue;
            if ("BLOCKED".equalsIgnoreCase(item.getStatus())) {
                out.add(new ControlException(
                    "BLOCKED_TASK", Severity.CRITICAL,
                    "Blocked task: " + item.getTitle(),
                    item.getBlockedReason() == null || item.getBlockedReason().isBlank()
                        ? "Marked blocked."
                        : item.getBlockedReason().trim(),
                    "TASK", item.getId(), null, item.getDueDate()
                ));
                continue;
            }
            if (today != null && item.getDueDate() != null && item.getDueDate().isBefore(today)) {
                out.add(new ControlException(
                    "OVERDUE_TASK", overdueSeverity(item.getPriority()),
                    "Overdue task: " + item.getTitle(),
                    "Due " + item.getDueDate(),
                    "TASK", item.getId(), null, item.getDueDate()
                ));
            }
        }
    }

    private void collectPackageExceptions(
        List<ControlException> out,
        List<DeliveryPackage> packages
    ) {
        for (DeliveryPackage deliveryPackage : packages) {
            if (deliveryPackage.getHealth() == PackageHealth.ON_TRACK) continue;
            boolean blocked = deliveryPackage.getHealth() == PackageHealth.BLOCKED;
            out.add(new ControlException(
                blocked ? "PACKAGE_BLOCKED" : "PACKAGE_AT_RISK",
                blocked ? Severity.CRITICAL : Severity.WARNING,
                (blocked ? "Package blocked: " : "Package needs attention: ")
                    + deliveryPackage.getName(),
                deliveryPackage.getHealthReason() == null
                    ? blocked ? "The delivery package is marked blocked."
                        : "The delivery package is marked as needing attention."
                    : deliveryPackage.getHealthReason(),
                "DELIVERY_PACKAGE", deliveryPackage.getId(), deliveryPackage.getId(), null
            ));
        }
    }

    private void collectApprovalExceptions(
        List<ControlException> out,
        List<Approval> approvals,
        LocalDate today
    ) {
        for (Approval approval : approvals) {
            if (approval.getStatus() == ApprovalStatus.EXPIRED
                || (approval.isPending() && approval.isExpired(applicationTime.now()))) {
                out.add(new ControlException(
                    "APPROVAL_EXPIRED", Severity.WARNING,
                    "Approval expired: " + approval.getTitle(),
                    recipientDetail(approval, "The approval link expired without a decision."),
                    "APPROVAL", approval.getId(), null, approval.getDueDate()
                ));
                continue;
            }
            if (approval.isPending()
                && today != null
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
            "Package forecasts exceed budget by "
                + currency + variance.stripTrailingZeros().toPlainString(),
            "The current package forecast exceeds " + currency
                + safeAmount(allocated) + " assigned across packages. Committed so far: "
                + currency + safeAmount(financials.committedTotal()) + ".",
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
