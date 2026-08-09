package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.ControlException;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.ControlExceptionReport;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.FinancialTotals;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator.Severity;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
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
        UUID packageId = UUID.randomUUID();
        DeliveryPackage deliveryPackage = packageItem(packageId, "Breakout Rooms");

        Task overdue = packageTask(packageId, "Order signage", "HIGH", "OPEN", today.minusDays(3));
        Task blocked = packageTask(packageId, "Book crew", "MEDIUM", "BLOCKED", null);
        Task done = packageTask(packageId, "Send invites", "HIGH", "DONE", today.minusDays(10));
        Task future = packageTask(packageId, "Final checks", "LOW", "OPEN", today.plusDays(5));

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(deliveryPackage), List.of(), List.of(overdue, blocked, done, future),
            List.of(), List.of(), noFinancials());

        assertThat(report.exceptions()).extracting(ControlException::type)
            .containsExactlyInAnyOrder("OVERDUE_TASK", "BLOCKED_TASK");
        assertThat(report.criticalCount()).isEqualTo(2);
        assertThat(report.exceptions()).allSatisfy(e -> assertThat(e.detail()).contains("Breakout Rooms"));
    }

    @Test
    void lowPriorityOverdueIsAWarningAndBlockedTasksAreCritical() {
        Task overdueLow = task("Collect badges", "LOW", "OPEN",
            today.minusDays(1));
        Task blocked = task("Confirm caterer", "HIGH", "BLOCKED", null);
        Task done = task("Old chore", "HIGH", "DONE", today.minusDays(9));

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(overdueLow, blocked, done),
            List.of(), noFinancials());

        assertThat(report.exceptions()).hasSize(2);
        assertThat(byType(report, "OVERDUE_TASK").severity())
            .isEqualTo(Severity.WARNING);
        assertThat(byType(report, "BLOCKED_TASK").severity())
            .isEqualTo(Severity.CRITICAL);
    }

    @Test
    void flagsAtRiskServicesAndStalledApprovals() {
        DeliveryPackage blockedPackage = packageItem(UUID.randomUUID(), "Event Technology");
        blockedPackage.setHealth(PackageHealth.BLOCKED);

        Approval overdueApproval = new Approval();
        overdueApproval.setStatus(ApprovalStatus.SENT);
        overdueApproval.setTitle("Stage design sign-off");
        overdueApproval.setDueDate(today.minusDays(2));
        Approval pendingOnTime = new Approval();
        pendingOnTime.setStatus(ApprovalStatus.SENT);
        pendingOnTime.setTitle("Budget uplift");
        pendingOnTime.setDueDate(today.plusDays(3));

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(blockedPackage), List.of(), List.of(), List.of(),
            List.of(overdueApproval, pendingOnTime), noFinancials());

        assertThat(report.exceptions()).extracting(ControlException::type)
            .containsExactlyInAnyOrder("PACKAGE_BLOCKED", "APPROVAL_OVERDUE");
        assertThat(byType(report, "PACKAGE_BLOCKED").severity())
            .isEqualTo(Severity.CRITICAL);
    }

    @Test
    void budgetVarianceSeverityScalesWithTheOvercommitmentShare() {
        ControlExceptionReport small = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(), List.of(),
            new FinancialTotals(new BigDecimal("100000"), new BigDecimal("101000"),
                new BigDecimal("1000"), "EUR"));
        ControlExceptionReport large = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(), List.of(),
            new FinancialTotals(new BigDecimal("100000"), new BigDecimal("110000"),
                new BigDecimal("10000"), "EUR"));
        ControlExceptionReport none = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(), List.of(),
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
        Task warning = task("Minor chore", "LOW", "OPEN", today.minusDays(1));
        Task critical = task("Blocked setup", "HIGH", "BLOCKED", null);

        ControlExceptionReport report = evaluator.evaluate(
            today, List.of(), List.of(), List.of(), List.of(warning, critical),
            List.of(), noFinancials());

        assertThat(report.exceptions().get(0).severity()).isEqualTo(Severity.CRITICAL);
        assertThat(report.criticalCount()).isEqualTo(1);
        assertThat(report.warningCount()).isEqualTo(1);
    }

    private DeliveryPackage packageItem(UUID id, String name) {
        DeliveryPackage item = new DeliveryPackage();
        item.setId(id);
        item.setName(name);
        return item;
    }

    private Task packageTask(UUID packageId, String title, String priority,
        String status, LocalDate dueDate) {
        Task item = task(title, priority, status, dueDate);
        item.setParentContextId(packageId);
        return item;
    }

    private Task task(String title, String priority, String status,
        LocalDate dueDate) {
        Task item = new Task();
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
