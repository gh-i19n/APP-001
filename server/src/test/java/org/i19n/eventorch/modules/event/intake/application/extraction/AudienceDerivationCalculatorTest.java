package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.AudienceBreakdownItem;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class AudienceDerivationCalculatorTest {

    private final AudienceDerivationCalculator calculator = new AudienceDerivationCalculator();

    private Audience audienceWithBreakdown(Integer expectedAttendance) {
        return new Audience(
            expectedAttendance,
            null,
            "Enterprise CIOs and CTOs",
            List.of(),
            List.of(
                new AudienceBreakdownItem(
                    "In-person attendees", 2000, "ONSITE", List.of("venue sizing")),
                new AudienceBreakdownItem(
                    "Onsite support", 250, "SUPPORT", List.of("catering")),
                new AudienceBreakdownItem(
                    "Online registrations", 75_000, "ONLINE", List.of("stream capacity"))
            ),
            2250,
            75_000,
            77_250,
            null,
            null
        );
    }

    @Test
    void editedExpectedAttendanceUpdatesPrimarySegmentAndDerivedCounts() {
        Audience reconciled = calculator.reconcileAfterEdit(
            audienceWithBreakdown(6000),
            Set.of("expectedAttendance", "audienceProfile")
        );

        assertThat(reconciled.breakdown().getFirst().count()).isEqualTo(6000);
        assertThat(reconciled.expectedAttendance()).isEqualTo(6000);
        assertThat(reconciled.onsitePlanningCount()).isEqualTo(6250);
        assertThat(reconciled.onlinePlanningCount()).isEqualTo(75_000);
        assertThat(reconciled.totalReach()).isEqualTo(81_250);
    }

    @Test
    void editedBreakdownRecomputesDerivedCountsAndExpectedAttendance() {
        Audience stored = new Audience(
            2000,
            null,
            null,
            List.of(),
            List.of(
                new AudienceBreakdownItem("In-person attendees", 3500, "ONSITE", List.of()),
                new AudienceBreakdownItem("Online registrations", 40_000, "ONLINE", List.of())
            ),
            2250,
            75_000,
            77_250,
            null,
            null
        );

        Audience reconciled =
            calculator.reconcileAfterEdit(stored, Set.of("breakdown"));

        assertThat(reconciled.expectedAttendance()).isEqualTo(3500);
        assertThat(reconciled.onsitePlanningCount()).isEqualTo(3500);
        assertThat(reconciled.onlinePlanningCount()).isEqualTo(40_000);
        assertThat(reconciled.totalReach()).isEqualTo(43_500);
    }

    @Test
    void withoutBreakdownTheEditedAttendanceIsKeptAndNothingIsDerived() {
        Audience stored = new Audience(450, null, "Team", List.of(), null, null);

        Audience reconciled =
            calculator.reconcileAfterEdit(stored, Set.of("expectedAttendance"));

        assertThat(reconciled.expectedAttendance()).isEqualTo(450);
        assertThat(reconciled.onsitePlanningCount()).isNull();
        assertThat(reconciled.onlinePlanningCount()).isNull();
        assertThat(reconciled.totalReach()).isNull();
    }

    @Test
    void editedAttendanceSurvivesWhenNoSegmentCanAbsorbIt() {
        Audience stored = new Audience(
            900,
            null,
            null,
            List.of(),
            List.of(new AudienceBreakdownItem("Unsized group", null, "ONSITE", List.of())),
            null,
            null,
            null,
            null,
            null
        );

        Audience reconciled =
            calculator.reconcileAfterEdit(stored, Set.of("expectedAttendance"));

        assertThat(reconciled.expectedAttendance()).isEqualTo(900);
    }

    @Test
    void nonAudienceCountEditsStillReconcileStaleDerivedValues() {
        Audience reconciled = calculator.reconcileAfterEdit(
            audienceWithBreakdown(6000),
            Set.of("audienceProfile")
        );

        // expectedAttendance was stale (6000) against segments (2000):
        // segments win when the planner did not edit the count itself.
        assertThat(reconciled.expectedAttendance()).isEqualTo(2000);
        assertThat(reconciled.onsitePlanningCount()).isEqualTo(2250);
        assertThat(reconciled.totalReach()).isEqualTo(77_250);
    }
}
