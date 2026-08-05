package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The backstop that guarantees no cost line reaches the budget without a
 * chart-of-accounts heading.
 *
 * A line with no heading has no lane, so it has no control account — money with
 * no accountable owner, which is precisely the failure the budget model exists to
 * prevent. This is the last thing standing between a vague AI label and that.
 */
class CostCategoryClassifierTest {

    private final CostCategoryClassifier classifier = new CostCategoryClassifier();

    @ParameterizedTest
    @CsvSource({
        "Venue hire and site setup,           VENUE_AND_PRODUCTION",
        "Hybrid broadcast master control,     VENUE_AND_PRODUCTION",
        "Catering and beverage service,       HOSPITALITY_AND_TRAVEL",
        "Delegate registration and check-in,  GUEST_MANAGEMENT",
        "Keynote speaker fees,                PROGRAMME_AND_EXPERIENCE",
        "Print and signage production,        MARKETING_AND_COMMS",
        "Event insurance and permits,         RISK_AND_COMPLIANCE",
        "On-site crew and stewards,           TEAM_AND_DELIVERY",
        "Supplier contracting support,        RISK_AND_COMPLIANCE"
    })
    void aCostLineIsFiledByItsWording(String label, EventCapability expected) {
        assertThat(classifier.classify(label)).isEqualTo(expected);
    }

    /**
     * Event cost labels overlap freely. "Speaker travel" is hospitality before it
     * is programme; matching programme first would file a travel cost in the
     * programme lane and make its overrun somebody else's problem.
     */
    @Test
    void overlappingWordingResolvesToTheMoreSpecificHeading() {
        assertThat(classifier.classify("Speaker travel and accommodation"))
            .isEqualTo(EventCapability.HOSPITALITY_AND_TRAVEL);
    }

    /**
     * An unclassifiable line now returns null rather than falling to a catch-all.
     *
     * <p>This inverts the old rule deliberately. EVENT_DEFINITION was the
     * catch-all, and filing real money under a heading picked for convenience is
     * the failure the capability model exists to prevent. A null capability
     * surfaces to the planner as "Uncategorised" — a state to resolve, not a
     * guess to bury.
     */
    @Test
    void anUnrecognisableLineIsLeftUnclassifiedRatherThanGuessed() {
        assertThat(classifier.classify("Miscellaneous")).isNull();
        assertThat(classifier.classify(null)).isNull();
        assertThat(classifier.classify("")).isNull();
    }

    /** Supplier and contracting spend reports under the heading that owns it. */
    @Test
    void procurementWordingReportsUnderRiskAndCompliance() {
        assertThat(classifier.classify("Supplier contract management"))
            .isEqualTo(EventCapability.RISK_AND_COMPLIANCE);
    }

    /**
     * The model has the brief's context and these keyword rules do not, so a
     * heading the model chose is never second-guessed.
     */
    @Test
    void aHeadingTheModelAlreadyChoseIsNeverOverridden() {
        assertThat(classifier.classifyIfAbsent(EventCapability.TEAM_AND_DELIVERY, "Venue hire"))
            .as("keyword rules must not overrule the model's own classification")
            .isEqualTo(EventCapability.TEAM_AND_DELIVERY);
    }

    @Test
    void aMissingHeadingIsFilledIn() {
        assertThat(classifier.classifyIfAbsent(null, "Venue hire"))
            .isEqualTo(EventCapability.VENUE_AND_PRODUCTION);
    }
}
