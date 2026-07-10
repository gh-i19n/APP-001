package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.ControlException;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.ControlExceptionReport;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.FinancialTotals;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.Severity;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementLifecycle;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ControlExceptionEvaluatorTest {

    private final ControlExceptionEvaluator evaluator = new ControlExceptionEvaluator();
    private final LocalDate today = LocalDate.of(2027, 1, 15);

    @Test
    void flagsOverdueAndBlockedTasksButNotCompletedOnes() {
        UUID serviceId = UUID.randomUUID();
        ServiceRequirement service = new ServiceRequirement();
        service.setId(serviceId);
        service.setServiceName("Breakout Rooms");

        ServiceTask overdue = task(serviceId, "Order signage", "HIGH",
            today.minusDays(3), null);
        ServiceTask blocked = task(serviceId, "Book crew", "MEDIUM",
            null, "Waiting on venue access list");
        ServiceTask done = task(serviceId, "Send invites", "HIGH",
            today.minusDays(10), null);
        done.setStatus("COMPLETED");
        ServiceTask future = task(serviceId, "Final checks", "LOW",
            today.plusDays(5), null);

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(service), List.of(overdue, blocked, done, future),
            List.of(), List.of(), noFinancials());

        assertThat(report.exceptions()).extracting(ControlException::type)
            .containsExactlyInAnyOrder("OVERDUE_TASK", "BLOCKED_TASK");
        assertThat(report.criticalCount()).isEqualTo(2);
        assertThat(report.exceptions())
            .allSatisfy(e -> assertThat(e.detail()).contains("Breakout Rooms"));
    }

    @Test
    void lowPriorityOverdueIsAWarningAndBlockedWorkItemsAreCritical() {
        WorkItem overdueLow = workItem("Collect badges", "LOW", "OPEN",
            today.minusDays(1));
        WorkItem blocked = workItem("Confirm caterer", "HIGH", "BLOCKED", null);
        WorkItem done = workItem("Old chore", "HIGH", "DONE", today.minusDays(9));

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(), List.of(), List.of(overdueLow, blocked, done),
            List.of(), noFinancials());

        assertThat(report.exceptions()).hasSize(2);
        assertThat(byType(report, "OVERDUE_WORK_ITEM").severity())
            .isEqualTo(Severity.WARNING);
        assertThat(byType(report, "BLOCKED_WORK_ITEM").severity())
            .isEqualTo(Severity.CRITICAL);
    }

    @Test
    void flagsAtRiskServicesAndStalledApprovals() {
        ServiceRequirement atRisk = new ServiceRequirement();
        atRisk.setId(UUID.randomUUID());
        atRisk.setServiceName("Event Technology");
        atRisk.setLifecycleStatus(ServiceRequirementLifecycle.AT_RISK);

        Approval overdueApproval = new Approval();
        overdueApproval.setStatus(ApprovalStatus.SENT);
        overdueApproval.setTitle("Stage design sign-off");
        overdueApproval.setDueDate(today.minusDays(2));
        Approval pendingOnTime = new Approval();
        pendingOnTime.setStatus(ApprovalStatus.SENT);
        pendingOnTime.setTitle("Budget uplift");
        pendingOnTime.setDueDate(today.plusDays(3));

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(atRisk), List.of(), List.of(),
            List.of(overdueApproval, pendingOnTime), noFinancials());

        assertThat(report.exceptions()).extracting(ControlException::type)
            .containsExactlyInAnyOrder("SERVICE_AT_RISK", "APPROVAL_OVERDUE");
        assertThat(byType(report, "SERVICE_AT_RISK").severity())
            .isEqualTo(Severity.CRITICAL);
    }

    @Test
    void budgetVarianceSeverityScalesWithTheOvercommitmentShare() {
        ControlExceptionReport small = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(),
            new FinancialTotals(new BigDecimal("100000"), new BigDecimal("101000"),
                new BigDecimal("1000"), "EUR"));
        ControlExceptionReport large = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(),
            new FinancialTotals(new BigDecimal("100000"), new BigDecimal("110000"),
                new BigDecimal("10000"), "EUR"));
        ControlExceptionReport none = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(),
            new FinancialTotals(new BigDecimal("100000"), new BigDecimal("90000"),
                new BigDecimal("-10000"), "EUR"));

        assertThat(byType(small, "BUDGET_VARIANCE").severity())
            .isEqualTo(Severity.WARNING);
        assertThat(byType(large, "BUDGET_VARIANCE").severity())
            .isEqualTo(Severity.CRITICAL);
        assertThat(none.exceptions()).isEmpty();
    }

    @Test
    void criticalExceptionsSortAheadOfWarnings() {
        WorkItem warning = workItem("Minor chore", "LOW", "OPEN", today.minusDays(1));
        WorkItem critical = workItem("Blocked setup", "HIGH", "BLOCKED", null);

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(), List.of(), List.of(warning, critical),
            List.of(), noFinancials());

        assertThat(report.exceptions().get(0).severity()).isEqualTo(Severity.CRITICAL);
        assertThat(report.criticalCount()).isEqualTo(1);
        assertThat(report.warningCount()).isEqualTo(1);
    }

    private ServiceTask task(UUID serviceId, String title, String priority,
        LocalDate dueDate, String blockedReason) {
        ServiceTask task = new ServiceTask();
        task.setId(UUID.randomUUID());
        task.setServiceRequirementId(serviceId);
        task.setTitle(title);
        task.setPriority(priority);
        task.setDueDate(dueDate);
        task.setBlockedReason(blockedReason);
        return task;
    }

    private WorkItem workItem(String title, String priority, String status,
        LocalDate dueDate) {
        WorkItem item = new WorkItem();
        item.setId(UUID.randomUUID());
        item.setTitle(title);
        item.setPriority(priority);
        item.setStatus(status);
        item.setDueDate(dueDate);
        return item;
    }

    private FinancialTotals noFinancials() {
        return new FinancialTotals(BigDecimal.ZERO, BigDecimal.ZERO,
            BigDecimal.ZERO, "EUR");
    }

    private ControlException byType(ControlExceptionReport report, String type) {
        return report.exceptions().stream()
            .filter(e -> e.type().equals(type))
            .findFirst()
            .orElseThrow();
    }
}
