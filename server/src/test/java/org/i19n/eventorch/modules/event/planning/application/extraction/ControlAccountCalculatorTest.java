package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The planning-package arithmetic, which is the figure a planner reads to answer
 * "what is this money for, and how much of it is still unspoken for?".
 *
 * Getting this wrong is expensive and quiet: a wrong remainder does not throw, it
 * just tells somebody they have money they do not have.
 */
class ControlAccountCalculatorTest {

    private final ControlAccountCalculator calculator = new ControlAccountCalculator();

    @Test
    void anUndecomposedLineIsEntirelyPlanningPackage() {
        BudgetLine line = line("Transport", "5000000");

        var decomposition = calculator.decompose(line, List.of());

        assertThat(decomposition.planningPackage()).isEqualByComparingTo("5000000");
        assertThat(decomposition.committedToWorkPackages()).isEqualByComparingTo("0");
        assertThat(decomposition.workPackageCount()).isZero();
        assertThat(decomposition.overAllocated()).isFalse();
    }

    @Test
    void workPackagesConsumeTheLineAndTheRemainderIsThePlanningPackage() {
        BudgetLine line = line("Venue Rental", "30000000");

        var decomposition = calculator.decompose(line, List.of(
            workPackage(line, "24000000"),
            workPackage(line, "4000000")));

        assertThat(decomposition.committedToWorkPackages()).isEqualByComparingTo("28000000");
        assertThat(decomposition.planningPackage()).isEqualByComparingTo("2000000");
        assertThat(decomposition.workPackageCount()).isEqualTo(2);
        assertThat(decomposition.overAllocated()).isFalse();
    }

    /**
     * "Not yet costed" is not "costed at nothing". An uncosted service is still
     * work the line is expected to pay for, so it counts as a work package while
     * contributing nothing — otherwise a fully-decomposed-but-uncosted line would
     * look identical to an untouched one.
     */
    @Test
    void anUncostedWorkPackageCountsButContributesNothing() {
        BudgetLine line = line("Catering", "18000000");

        var decomposition = calculator.decompose(line, List.of(
            workPackage(line, "10000000"),
            workPackage(line, null)));

        assertThat(decomposition.committedToWorkPackages()).isEqualByComparingTo("10000000");
        assertThat(decomposition.planningPackage()).isEqualByComparingTo("8000000");
        assertThat(decomposition.workPackageCount()).isEqualTo(2);
    }

    /**
     * Reported, not clamped. A planner who has costed beyond the line needs to see
     * the overrun; a tidy zero would hide it.
     */
    @Test
    void overAllocationIsReportedAsANegativeRemainder() {
        BudgetLine line = line("Security", "4000000");

        var decomposition = calculator.decompose(line, List.of(
            workPackage(line, "3000000"),
            workPackage(line, "2500000")));

        assertThat(decomposition.planningPackage()).isEqualByComparingTo("-1500000");
        assertThat(decomposition.overAllocated()).isTrue();
    }

    @Test
    void servicesAreAttributedOnlyToTheLineTheyDrawFrom() {
        BudgetLine venue = line("Venue Rental", "30000000");
        BudgetLine catering = line("Catering", "18000000");

        var decompositions = calculator.decomposeAll(
            List.of(venue, catering),
            List.of(workPackage(venue, "24000000"), workPackage(catering, "10000000")));

        assertThat(decompositions).hasSize(2);
        assertThat(decompositions.get(0).planningPackage()).isEqualByComparingTo("6000000");
        assertThat(decompositions.get(1).planningPackage()).isEqualByComparingTo("8000000");
    }

    @Test
    void linesRollUpToTheControlAccountThatOwnsThem() {
        BudgetLine first = line("Venue Rental", "30000000");
        BudgetLine second = line("Production and AV", "15000000");
        first.setCapabilityType(EventCapability.VENUE_AND_PRODUCTION);
        second.setCapabilityType(EventCapability.VENUE_AND_PRODUCTION);

        var totals = calculator.rollUpToControlAccounts(
            List.of(first, second),
            List.of(workPackage(first, "24000000")));

        assertThat(totals).singleElement().satisfies(account -> {
            assertThat(account.capability()).isEqualTo(EventCapability.VENUE_AND_PRODUCTION);
            assertThat(account.baselined()).isEqualByComparingTo("45000000");
            assertThat(account.committedToWorkPackages()).isEqualByComparingTo("24000000");
            assertThat(account.planningPackage()).isEqualByComparingTo("21000000");
            assertThat(account.lineCount()).isEqualTo(2);
        });
    }

    /**
     * An unplaced line has no accountable owner yet. Bucketing such lines into a
     * shared pseudo-account would let real money contribute to totals nobody owns,
     * which is the attribution failure this model exists to prevent.
     */
    @Test
    void unplacedLinesAreExcludedFromControlAccountTotals() {
        BudgetLine placed = line("Staffing", "7000000");
        placed.setCapabilityType(EventCapability.TEAM_AND_DELIVERY);
        BudgetLine unplaced = line("New Budget line", "80000001");

        var totals = calculator.rollUpToControlAccounts(List.of(placed, unplaced), List.of());

        assertThat(totals).singleElement().satisfies(account ->
            assertThat(account.baselined()).isEqualByComparingTo("7000000"));
    }

    @Test
    void overAllocationCheckIgnoresTheServiceBeingRecosted() {
        BudgetLine line = line("Venue Rental", "30000000");

        assertThat(calculator.wouldOverAllocate(line, List.of(workPackage(line, "24000000")),
            new BigDecimal("6000000")))
            .as("exactly consuming the line is not an overdraw")
            .isFalse();
        assertThat(calculator.wouldOverAllocate(line, List.of(workPackage(line, "24000000")),
            new BigDecimal("6000001")))
            .isTrue();
    }

    private BudgetLine line(String label, String allocated) {
        BudgetLine line = new BudgetLine();
        line.setId(UUID.randomUUID());
        line.setLabel(label);
        line.setAllocatedAmount(allocated == null ? null : new BigDecimal(allocated));
        return line;
    }

    private ServiceRequirement workPackage(BudgetLine line, String allocated) {
        ServiceRequirement service = new ServiceRequirement();
        service.setId(UUID.randomUUID());
        service.setBudgetLineId(line.getId());
        service.setAllocatedAmount(allocated == null ? null : new BigDecimal(allocated));
        return service;
    }
}
