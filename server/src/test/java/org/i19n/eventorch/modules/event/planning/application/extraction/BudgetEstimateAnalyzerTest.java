package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateAnalysis;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BudgetEstimateAnalyzerTest {

    private final BudgetEstimateAnalyzer analyzer = new BudgetEstimateAnalyzer();

    private BudgetEstimateDraft draft(BudgetEstimateDraft.EstimateLine... lines) {
        return new BudgetEstimateDraft(List.of(lines), List.of(), List.of("Attendance: 200"), "MEDIUM", "GBP", List.of());
    }

    private BudgetEstimateDraft.EstimateLine line(EventCapability capability, String amount) {
        return new BudgetEstimateDraft.EstimateLine(
            "Line " + capability, "scope", capability, new BigDecimal(amount), "why", "MEDIUM", null, null);
    }

    private EventBudget givenBudget(String total) {
        EventBudget budget = new EventBudget();
        budget.setTotalAmount(new BigDecimal(total));
        budget.setCurrency("GBP");
        return budget;
    }

    @Test
    void sumsLinesIntoEstimatedTotal() {
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "10000"),
                  line(EventCapability.HOSPITALITY_AND_TRAVEL, "5000")),
            givenBudget("20000"));

        assertThat(analysis.estimatedTotal()).isEqualByComparingTo("15000.00");
    }

    @Test
    void marksUnderBudgetWhenEstimateFallsBelowToleranceBand() {
        // given 20000, estimate 15000 → -25%, outside the ±10% band
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "15000")),
            givenBudget("20000"));

        assertThat(analysis.status()).isEqualTo(BudgetEstimateAnalysis.Status.UNDER);
        assertThat(analysis.variance()).isEqualByComparingTo("-5000.00");
        assertThat(analysis.variancePercent()).isEqualTo(-25.0);
    }

    @Test
    void marksOverBudgetWhenEstimateExceedsToleranceBand() {
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "30000")),
            givenBudget("20000"));

        assertThat(analysis.status()).isEqualTo(BudgetEstimateAnalysis.Status.OVER);
        assertThat(analysis.variance()).isEqualByComparingTo("10000.00");
    }

    @Test
    void marksOnTargetInsideToleranceBand() {
        // given 20000, estimate 21000 → +5%, within ±10%
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "21000")),
            givenBudget("20000"));

        assertThat(analysis.status()).isEqualTo(BudgetEstimateAnalysis.Status.ON_TARGET);
    }

    @Test
    void reportsNoBudgetWhenGivenBudgetIsMissing() {
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "10000")),
            null);

        assertThat(analysis.status()).isEqualTo(BudgetEstimateAnalysis.Status.NO_BUDGET);
        assertThat(analysis.variance()).isNull();
        assertThat(analysis.variancePercent()).isNull();
        assertThat(analysis.estimatedTotal()).isEqualByComparingTo("10000.00");
    }

    @Test
    void aggregatesBreakdownByCapabilityWithShareOfTotal() {
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(line(EventCapability.VENUE_AND_PRODUCTION, "6000"),
                  line(EventCapability.VENUE_AND_PRODUCTION, "2000"),
                  line(EventCapability.HOSPITALITY_AND_TRAVEL, "2000")),
            givenBudget("10000"));

        assertThat(analysis.breakdown()).hasSize(2);
        BudgetEstimateAnalysis.CapabilityBreakdown venue = analysis.breakdown().stream()
            .filter(b -> b.capabilityType() == EventCapability.VENUE_AND_PRODUCTION)
            .findFirst().orElseThrow();
        assertThat(venue.amount()).isEqualByComparingTo("8000.00");
        assertThat(venue.shareOfTotal()).isEqualTo(80.0);
    }

    /**
     * An unclassifiable cost is a state to show the planner, not something to
     * file under a convenient heading. EVENT_DEFINITION used to be that
     * convenient heading; with it gone, such a line is simply absent from the
     * breakdown and surfaces as uncategorised instead.
     */
    @Test
    void leavesNullCapabilityLinesOutOfTheBreakdownEntirely() {
        BudgetEstimateAnalysis analysis = analyzer.analyze(
            draft(new BudgetEstimateDraft.EstimateLine(
                "Uncategorised", "scope", null, new BigDecimal("1000"), "why", "LOW", null, null)),
            givenBudget("1000"));

        assertThat(analysis.breakdown()).isEmpty();
    }
}
