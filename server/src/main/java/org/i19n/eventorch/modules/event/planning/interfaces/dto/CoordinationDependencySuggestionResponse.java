package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.CoordinationDependencyWorkflowService;

import java.util.List;

/** HTTP shape for a saved, planner-reviewable dependency suggestion draft. */
public record CoordinationDependencySuggestionResponse(
    List<Suggestion> suggestions,
    String status,
    String outcome,
    String message,
    CoordinationDependencyWorkflowService.ReviewDiagnostics diagnostics
) {
    /** Maps an application result to the public response contract. */
    public static CoordinationDependencySuggestionResponse from(
        CoordinationDependencyWorkflowService.SuggestionSet result
    ) {
        return new CoordinationDependencySuggestionResponse(
            result.suggestions().stream().map(Suggestion::from).toList(), result.status(),
            result.outcome(), result.message(), result.diagnostics());
    }

    /** One proposed package or service link. */
    public record Suggestion(
        String id, String kind, String predecessorId, String successorId,
        boolean blocking, String reason, String rationale, String confidence, String source,
        org.i19n.eventorch.modules.event.intake.application.extraction.port.CorporateEventAIPort.DependencyHandoffEvidence handoff
    ) {
        /** Copies an application suggestion into the HTTP contract. */
        public static Suggestion from(CoordinationDependencyWorkflowService.Suggestion item) {
            return new Suggestion(item.id(), item.kind(), item.predecessorId(), item.successorId(),
                item.blocking(), item.reason(), item.rationale(), item.confidence(), item.source(), item.handoff());
        }
    }
}
