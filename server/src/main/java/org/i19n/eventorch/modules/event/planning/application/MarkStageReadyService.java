package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.springframework.stereotype.Service;

/**
 * Marks a lifecycle stage ready for its gate, and — for Concept — brings the
 * approved budget estimate into the operational budget while doing so.
 *
 * <p>Why the import lives here: the estimate used to reach the budget only when
 * a planner remembered to press "Import as budget lines" on the Budget page.
 * That made two things true that should not be. It was tedious busywork for a
 * step that has exactly one correct outcome, and — the real problem — it left
 * the ordering open. Coordination plan generation <em>reads the budget lines</em>
 * to decide which services exist, so a planner who generated the Master Plan
 * before importing got a materially different plan from one who imported first.
 * Two planners doing the same work in a different order produced different
 * events. Importing at a fixed point in the lifecycle closes that.
 *
 * <p>Concept readiness is the right fixed point because it is the first moment
 * the import is guaranteed to be allowed: "Client approval granted"
 * ({@code EVENT_PLAN_APPROVED}) is a BLOCKER check in Concept readiness, and it
 * is satisfied exactly when the concept baseline locks. The importer refuses to
 * run on an unlocked concept, so any earlier trigger would fail by design.
 *
 * <p>This is a thin façade over two existing application services — it fetches
 * nothing and computes nothing of its own.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class MarkStageReadyService {

    private final EventService eventService;
    private final BudgetEstimateBridgeService budgetEstimateBridgeService;

    /**
     * Marks the stage ready, then imports the approved estimate when the stage
     * is Concept. Returns the event as saved by the stage transition.
     *
     * <p>Intentionally <em>not</em> {@code @Transactional}: the two steps each
     * own their own transaction, so the import committing or failing is
     * independent of the stage transition that already committed. Wrapping them
     * in one transaction would undo the stage change when an unrelated budget
     * state refused the import — and marking the inner call REQUIRES_NEW would
     * not help, since a self-invocation never passes through the proxy that
     * would honour it.
     */
    public Event markStageReady(String idOrSlug, EventStage stage) {
        Event event = eventService.markStageReady(idOrSlug, stage);
        if (stage == EventStage.CONCEPT) {
            importApprovedEstimate(idOrSlug);
        }
        return event;
    }

    /**
     * Brings the approved estimate into the budget, swallowing the refusals the
     * importer raises for operational budget states.
     *
     * <p>Deliberately non-fatal. The stage transition has already committed in
     * its own transaction by the time this runs. Readiness is a statement about the
     * concept; a budget that happens to be locked, out for client approval, or
     * in another currency is an unrelated operational state, and letting it
     * veto a stage gate the planner has legitimately reached would trade one
     * workflow conflict for another. The planner still has the manual import on
     * the Budget page to retry once that state clears, and the import is
     * idempotent, so retrying costs nothing.
     *
     * <p>An event with no approved estimate at all is the ordinary case for
     * events that never produced one, so it is not treated as a problem.
     */
    private void importApprovedEstimate(String idOrSlug) {
        try {
            BudgetEstimateBridgeService.SeedResult result =
                budgetEstimateBridgeService.seedLinesFromApprovedEstimate(idOrSlug);
            log.info("Concept readiness imported the approved estimate for {}: "
                    + "{} line(s), {} skipped, {} service(s) created.",
                idOrSlug, result.imported(), result.skipped(), result.servicesCreated());
        } catch (RuntimeException e) {
            // Logged rather than rethrown — see the method comment. The planner
            // sees the budget is still empty on the Coordination entry prompt,
            // which is where the retry lives.
            log.warn("Concept readiness could not import the approved estimate for {}: {}",
                idOrSlug, e.getMessage());
        }
    }
}
