package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator.ChecklistItem;
import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator.ChecklistReport;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class CloseoutChecklistEvaluatorTest {

    private final CloseoutChecklistEvaluator evaluator = new CloseoutChecklistEvaluator();

    @Test
    void aFullyClosedEventPassesEveryCheck() {
        Event event = eventWithDeliveryStagesComplete();
        PackageDeliverable done = new PackageDeliverable();
        done.setStatus(PackageDeliverableStatus.ACCEPTED);
        Task closed = new Task();
        closed.setStatus("DONE");
        Approval decided = new Approval();
        decided.setStatus(ApprovalStatus.APPROVED);

        ChecklistReport report = evaluator.evaluate(
            event, List.of(done), List.of(closed), List.of(decided),
            BigDecimal.ZERO, new BigDecimal("-500"), "EUR");

        assertThat(report.completedCount()).isEqualTo(report.totalCount());
        assertThat(report.items()).allMatch(ChecklistItem::complete);
    }

    @Test
    void openWorkOutstandingInvoicesAndOvercommitmentFailTheirChecks() {
        Event event = eventWithDeliveryStagesComplete();
        PackageDeliverable open = new PackageDeliverable();
        open.setStatus(PackageDeliverableStatus.DEFINED);
        Task blocked = new Task();
        blocked.setStatus("BLOCKED");
        Approval pending = new Approval();
        pending.setStatus(ApprovalStatus.SENT);

        ChecklistReport report = evaluator.evaluate(
            event, List.of(open), List.of(blocked), List.of(pending),
            new BigDecimal("12000"), new BigDecimal("3000"), "EUR");

        assertThat(byId(report, "STAGES_CLOSED").complete()).isTrue();
        assertThat(byId(report, "PACKAGE_OUTPUTS_COMPLETE").complete()).isFalse();
        assertThat(byId(report, "TASKS_COMPLETE").complete()).isFalse();
        assertThat(byId(report, "APPROVALS_DECIDED").complete()).isFalse();
        assertThat(byId(report, "INVOICES_SETTLED").complete()).isFalse();
        assertThat(byId(report, "INVOICES_SETTLED").detail()).contains("12000");
        assertThat(byId(report, "SPEND_WITHIN_ALLOCATION").complete()).isFalse();
        assertThat(report.completedCount()).isEqualTo(1);
    }

    @Test
    void incompleteDeliveryStagesFailTheStageCheck() {
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.startStage(EventStage.CONTROL);

        ChecklistReport report = evaluator.evaluate(
            event, List.of(), List.of(), List.of(),
            BigDecimal.ZERO, BigDecimal.ZERO, "EUR");

        assertThat(byId(report, "STAGES_CLOSED").complete()).isFalse();
        assertThat(byId(report, "STAGES_CLOSED").route()).contains("/overview");
    }

    private Event eventWithDeliveryStagesComplete() {
        Event event = new Event();
        event.setId(UUID.randomUUID());
        event.startStage(EventStage.CONTROL);
        event.completeStage(EventStage.CONTROL);
        event.startStage(EventStage.CULMINATION);
        event.completeStage(EventStage.CULMINATION);
        return event;
    }

    private ChecklistItem byId(ChecklistReport report, String id) {
        return report.items().stream()
            .filter(item -> item.id().equals(id))
            .findFirst()
            .orElseThrow();
    }
}
