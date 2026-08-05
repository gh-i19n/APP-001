package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The canonical owner of control-account arithmetic.
 *
 * The budget model borrows its shape from earned-value practice. A workstream is
 * the <em>control account</em>: the place money is baselined and where variance
 * becomes somebody's responsibility. A budget line is cost held at that account. A
 * service is a <em>work package</em> — a decomposition of that line into work
 * somebody will actually buy. Whatever is left on a line after its work packages
 * is a <em>planning package</em>: money that is committed to the lane but not yet
 * broken down.
 *
 * A planning package is a normal mid-planning state, not an error. Naming it is
 * the point — "NGN 5,000,000 held in Transport, not yet decomposed" is a sentence
 * a planner and a finance director both understand, where "not linked to a
 * service" told them nothing.
 *
 * This is a subsystem component under the repository's rules: stateless, takes
 * pre-loaded aggregates as arguments, and injects no repository. Callers fetch the
 * data and pass it in; this class only computes. Any surface that needs a planning
 * package, an over-allocation check, or a control-account total must come here
 * rather than write the sum inline, or the figures will drift apart.
 */
@Component
public class ControlAccountCalculator {

    private static final BigDecimal ZERO = BigDecimal.ZERO;

    /**
     * How one budget line decomposes.
     *
     * {@code planningPackage} is what remains undecomposed. It goes negative when
     * work packages have been costed beyond the line — reported rather than
     * clamped, because a planner needs to see the overrun, not a tidy zero.
     */
    public record LineDecomposition(
        UUID budgetLineId,
        String label,
        BigDecimal allocated,
        BigDecimal committedToWorkPackages,
        BigDecimal planningPackage,
        int workPackageCount,
        boolean overAllocated
    ) {}

    /** What one control account holds, once its lines are rolled up. */
    public record ControlAccountTotals(
        EventCapability capability,
        BigDecimal baselined,
        BigDecimal committedToWorkPackages,
        BigDecimal planningPackage,
        int lineCount
    ) {}

    /**
     * Decomposes one line against the services drawing from it.
     *
     * Services with no allocation are counted as work packages but contribute
     * nothing, because "not yet costed" is not the same as "costed at nothing" —
     * an uncosted service is still work the line is expected to pay for.
     */
    public LineDecomposition decompose(BudgetLine line, List<ServiceRequirement> workPackages) {
        BigDecimal allocated = safe(line.getAllocatedAmount());
        List<ServiceRequirement> drawing = workPackages == null ? List.of() : workPackages;
        BigDecimal committed = drawing.stream()
            .map(service -> safe(service.getAllocatedAmount()))
            .reduce(ZERO, BigDecimal::add);
        BigDecimal remainder = allocated.subtract(committed);
        return new LineDecomposition(
            line.getId(),
            line.getLabel(),
            allocated,
            committed,
            remainder,
            drawing.size(),
            remainder.signum() < 0);
    }

    /**
     * Decomposes every line, grouping the services that draw from each.
     *
     * One pass over the services rather than a scan per line, so a budget with many
     * lines does not become quadratic on the Budget page's hot path.
     */
    public List<LineDecomposition> decomposeAll(
        List<BudgetLine> lines,
        List<ServiceRequirement> services) {
        Map<UUID, List<ServiceRequirement>> byLine = new LinkedHashMap<>();
        for (ServiceRequirement service : services == null ? List.<ServiceRequirement>of() : services) {
            if (service.getBudgetLineId() != null) {
                byLine.computeIfAbsent(service.getBudgetLineId(), ignored -> new java.util.ArrayList<>())
                    .add(service);
            }
        }
        return (lines == null ? List.<BudgetLine>of() : lines).stream()
            .map(line -> decompose(line, byLine.getOrDefault(line.getId(), List.of())))
            .toList();
    }

    /**
     * Rolls the lines up to the control accounts that own them.
     *
     * Lines with no workstream are excluded rather than bucketed together. An
     * unplaced line has no accountable owner yet, and inventing a shared "unplaced"
     * account would let it quietly contribute to totals nobody owns — which is the
     * attribution failure the control-account model exists to prevent. Callers
     * surface those lines separately so a planner can place them.
     */
    public List<ControlAccountTotals> rollUpToControlAccounts(
        List<BudgetLine> lines,
        List<ServiceRequirement> services) {
        Map<UUID, LineDecomposition> decompositionByLine = new LinkedHashMap<>();
        for (LineDecomposition decomposition : decomposeAll(lines, services)) {
            decompositionByLine.put(decomposition.budgetLineId(), decomposition);
        }

        Map<EventCapability, ControlAccountTotals> totals = new LinkedHashMap<>();
        for (BudgetLine line : lines == null ? List.<BudgetLine>of() : lines) {
            EventCapability capability = line.getCapabilityType();
            if (capability == null) {
                continue;
            }
            LineDecomposition decomposition = decompositionByLine.get(line.getId());
            if (decomposition == null) {
                continue;
            }
            totals.merge(
                capability,
                new ControlAccountTotals(
                    capability,
                    decomposition.allocated(),
                    decomposition.committedToWorkPackages(),
                    decomposition.planningPackage(),
                    1),
                (existing, addition) -> new ControlAccountTotals(
                    capability,
                    existing.baselined().add(addition.baselined()),
                    existing.committedToWorkPackages().add(addition.committedToWorkPackages()),
                    existing.planningPackage().add(addition.planningPackage()),
                    existing.lineCount() + addition.lineCount()));
        }
        return List.copyOf(totals.values());
    }

    /**
     * Whether costing a work package at {@code proposedAmount} would overdraw its
     * line.
     *
     * {@code existingWorkPackages} must already exclude the service being costed,
     * or re-costing an existing service would count its own current amount twice
     * and reject a change that is actually within budget.
     */
    public boolean wouldOverAllocate(
        BudgetLine line,
        List<ServiceRequirement> existingWorkPackages,
        BigDecimal proposedAmount) {
        BigDecimal committed = (existingWorkPackages == null ? List.<ServiceRequirement>of() : existingWorkPackages)
            .stream()
            .map(service -> safe(service.getAllocatedAmount()))
            .reduce(ZERO, BigDecimal::add);
        return committed.add(safe(proposedAmount)).compareTo(safe(line.getAllocatedAmount())) > 0;
    }

    /** Treats an absent amount as zero so arithmetic never has to null-check. */
    private BigDecimal safe(BigDecimal amount) {
        return amount == null ? ZERO : amount;
    }
}
