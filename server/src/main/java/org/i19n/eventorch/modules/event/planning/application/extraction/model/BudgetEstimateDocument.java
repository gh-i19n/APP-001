package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * The persisted shape of a budget estimate: the raw {@link BudgetEstimateDraft}
 * (line items the planner can edit) paired with the derived
 * {@link BudgetEstimateAnalysis} (estimate-vs-given comparison). Stored as the
 * {@code draft_json} of a {@code BudgetEstimate} aggregate and snapshotted
 * verbatim into an immutable version on approval.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record BudgetEstimateDocument(
        BudgetEstimateDraft draft,
        BudgetEstimateAnalysis analysis) {
}
