package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.Audience;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization.AudienceBreakdownItem;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class AudienceDerivationCalculatorTest {

    private final AudienceDerivationCalculator calculator = new AudienceDerivationCalculator();

    private Audience audienceWithStaleCounts() {
        // Segments total on-site 2250 (2000 ONSITE + 250 SUPPORT) and online
        // 75_000, but the stored derived counts are deliberately stale.
        return new Audience(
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
            9999,
            9999,
            9999,
            null,
            null
        );
    }

    @Test
    void editedBreakdownRecomputesDerivedCountsFromSegments() {
        Audience stored = new Audience(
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

        // On-site is the sum of on-site-mode segments, online from online/hybrid,
        // reach from all — recomputed from the (edited) segments, not the stale
        // stored numbers.
        assertThat(reconciled.onsitePlanningCount()).isEqualTo(3500);
        assertThat(reconciled.onlinePlanningCount()).isEqualTo(40_000);
        assertThat(reconciled.totalReach()).isEqualTo(43_500);
    }

    @Test
    void staleDerivedCountsAreRecomputedFromSegmentsOnAnyEdit() {
        Audience reconciled = calculator.reconcileAfterEdit(
            audienceWithStaleCounts(),
            Set.of("audienceProfile")
        );

        // Segments win whenever a breakdown exists — the stale 9999s are cleared
        // and re-derived (2000 + 250 on-site, 75_000 online, 77_250 reach).
        assertThat(reconciled.onsitePlanningCount()).isEqualTo(2250);
        assertThat(reconciled.onlinePlanningCount()).isEqualTo(75_000);
        assertThat(reconciled.totalReach()).isEqualTo(77_250);
    }

    @Test
    void withoutBreakdownStoredCountsAreKept() {
        // A flat, unsegmented audience: the on-site count is the source value and
        // must survive an edit rather than being cleared to null.
        Audience stored = new Audience(
            null, "Team", List.of(), List.of(), 450, null, null, null, null);

        Audience reconciled =
            calculator.reconcileAfterEdit(stored, Set.of("onsitePlanningCount"));

        assertThat(reconciled.onsitePlanningCount()).isEqualTo(450);
        assertThat(reconciled.onlinePlanningCount()).isNull();
        assertThat(reconciled.totalReach()).isNull();
    }

    @Test
    void withoutBreakdownAllStoredCountsSurvive() {
        Audience stored = new Audience(
            null, "Hybrid team", List.of(), List.of(), 300, 1_000, 1_300, null, null);

        Audience reconciled =
            calculator.reconcileAfterEdit(stored, Set.of("onlinePlanningCount"));

        assertThat(reconciled.onsitePlanningCount()).isEqualTo(300);
        assertThat(reconciled.onlinePlanningCount()).isEqualTo(1_000);
        assertThat(reconciled.totalReach()).isEqualTo(1_300);
    }
}
