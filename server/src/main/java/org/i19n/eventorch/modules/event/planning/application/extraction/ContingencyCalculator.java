package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Canonical owner of the budget estimate's contingency reserve. Stateless — no
 * repository access, pure computation over a {@link BudgetEstimateDraft}.
 *
 * <p>Contingency must always be factored into a budget estimate — that is a
 * hard product requirement, not a suggestion. Previously the AI system prompt
 * never asked for a contingency line at all, so whether one appeared was pure
 * chance; when it did, the model picked its own figure with nothing checking
 * it. This component makes the amount deterministic: it is always at least
 * {@code subtotal × rate}, computed in code rather than left to the model, and
 * is enforced every time the draft is persisted (generation, planner edit, and
 * approval) so it can never be silently dropped or shrunk below the floor.
 *
 * <p>Also the single place that recognises a "Contingency" line by label, so
 * {@link org.i19n.eventorch.modules.event.planning.application.BudgetEstimateBridgeService}
 * and this class can never drift on what counts as the reserve line versus an
 * ordinary spendable cost line.
 */
@Component
public class ContingencyCalculator {

    /** Used when the planner does not choose a rate and no prior estimate exists to inherit one from. */
    public static final BigDecimal DEFAULT_RATE = new BigDecimal("0.10");

    public static final String CONTINGENCY_LABEL = "Contingency";
    private static final String CONTINGENCY_LABEL_PREFIX = "contingency";

    /**
     * Whether an estimate line is the contingency reserve rather than a
     * spendable cost line. Matches the normalized label's leading word — the
     * AI (when it proposes one at all) and this calculator both name lines
     * "Contingency", "Contingency reserve", "Contingency (10%)", etc. A real
     * cost line is virtually never named to start with "contingency".
     */
    public boolean isContingencyLine(String label) {
        return label != null && normalize(label).startsWith(CONTINGENCY_LABEL_PREFIX);
    }

    /**
     * Returns a draft whose single contingency line is at least
     * {@code subtotal(regular lines) × rate}. Any AI-proposed contingency
     * figure is kept if it already meets or exceeds the floor; otherwise it is
     * topped up. A draft with no contingency line at all gets one added.
     * Regular lines are never touched.
     */
    public BudgetEstimateDraft enforceFloor(BudgetEstimateDraft draft, BigDecimal rate) {
        BigDecimal effectiveRate = rate != null && rate.signum() >= 0 ? rate : DEFAULT_RATE;

        List<BudgetEstimateDraft.EstimateLine> regularLines = new ArrayList<>();
        BigDecimal existingContingency = BigDecimal.ZERO;
        for (BudgetEstimateDraft.EstimateLine line : draft.lines()) {
            if (line != null && isContingencyLine(line.label())) {
                if (line.estimatedAmount() != null) {
                    existingContingency = existingContingency.add(line.estimatedAmount());
                }
            } else if (line != null) {
                regularLines.add(line);
            }
        }

        BigDecimal subtotal = regularLines.stream()
            .map(BudgetEstimateDraft.EstimateLine::estimatedAmount)
            .filter(amount -> amount != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        // Uncatalogued scope is direct cost too. Excluding it would under-fund
        // the reserve, and would make contingency jump the moment a planner
        // resolved an item into a line — the figure must not depend on how far
        // through resolution they happen to be.
        subtotal = subtotal.add(draft.uncatalogued().stream()
            .map(BudgetEstimateDraft.UncataloguedItem::estimatedAmount)
            .filter(amount -> amount != null)
            .reduce(BigDecimal.ZERO, BigDecimal::add));
        BigDecimal floor = subtotal.multiply(effectiveRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal contingencyAmount = existingContingency.max(floor);

        List<BudgetEstimateDraft.EstimateLine> lines = new ArrayList<>(regularLines);
        lines.add(new BudgetEstimateDraft.EstimateLine(
            CONTINGENCY_LABEL,
            null,
            EventCapability.RISK_AND_COMPLIANCE,
            contingencyAmount,
            "Reserve of " + effectiveRate.multiply(BigDecimal.valueOf(100)) + "% of direct costs.",
            null,
            // No catalog slug: the reserve is a computed floor over the other
            // lines, not a capability anyone purchases.
            null,
            null));

        return new BudgetEstimateDraft(
            lines, draft.assumptions(), draft.factorsConsidered(),
            draft.overallConfidence(), draft.currency(), draft.uncatalogued());
    }

    private static String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }
}
