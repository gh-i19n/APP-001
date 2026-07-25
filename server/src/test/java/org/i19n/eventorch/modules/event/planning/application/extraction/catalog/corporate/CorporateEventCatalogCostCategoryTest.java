package org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.planning.application.CostCategoryDefaults;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamDefinition;
import org.i19n.eventorch.modules.event.planning.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Holds the two halves of the control-account model together.
 *
 * A workstream is the control account — the place budget is baselined and where
 * variance becomes somebody's responsibility. It reports under exactly one
 * chart-of-accounts heading. Two failure modes make that model incoherent, and
 * both are easy to introduce by adding a lane and forgetting the mapping:
 *
 * <ul>
 *   <li>a lane with no heading, whose money cannot roll up anywhere;</li>
 *   <li>a heading with no lane, which is how Team & Delivery came to hold real
 *       budget that no workstream could spend — the defect that started this
 *       refactor.</li>
 * </ul>
 */
class CorporateEventCatalogCostCategoryTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();

    /** Every lane the catalog can generate, across the shared set and all subtypes. */
    private List<WorkstreamDefinition> allLanes() {
        return Stream.concat(
                        Stream.of((String) null),
                        Arrays.stream(CorporateEventSubtype.values()).map(Enum::name))
                .flatMap(subtype -> catalog.workstreams(subtype).stream())
                .toList();
    }

    @Test
    void everyLaneReportsUnderACostCategory() {
        assertThat(allLanes())
                .allSatisfy(lane -> assertThat(lane.costCategoryCode())
                        .as("lane '%s' has no chart-of-accounts heading, so its budget cannot roll up",
                                lane.slug())
                        .isNotBlank());
    }

    @Test
    void everyLaneReportsUnderASeededCostCategory() {
        Set<String> seeded = Arrays.stream(EventCapability.values())
                .map(EventCapability::name)
                .collect(Collectors.toSet());

        assertThat(allLanes())
                .allSatisfy(lane -> assertThat(seeded)
                        .as("lane '%s' reports under '%s', which V115 does not seed",
                                lane.slug(), lane.costCategoryCode())
                        .contains(lane.costCategoryCode()));
    }

    /**
     * The reverse direction, and the one that caught the original defect: a seeded
     * heading with no lane beneath it can receive budget that nothing is able to
     * spend. Crew & Staffing exists precisely to close that gap for Team & Delivery.
     */
    @Test
    void everySeededCostCategoryHasAtLeastOneLane() {
        Set<String> covered = allLanes().stream()
                .map(WorkstreamDefinition::costCategoryCode)
                .collect(Collectors.toSet());

        assertThat(Arrays.stream(EventCapability.values()).map(EventCapability::name).toList())
                .allSatisfy(code -> assertThat(covered)
                        .as("cost category '%s' has no workstream, so budget filed under it "
                                + "would have no control account able to spend it", code)
                        .contains(code));
    }

    @Test
    void crewAndStaffingIsAnInternalLaneUnderTeamAndDelivery() {
        WorkstreamDefinition crew = catalog.workstreams(null).stream()
                .filter(lane -> "crew-and-staffing".equals(lane.slug()))
                .findFirst()
                .orElseThrow();

        assertThat(crew.costCategoryCode()).isEqualTo(CostCategoryDefaults.TEAM_AND_DELIVERY);
        assertThat(crew.responsibilities())
                .as("an internal lane is only generated when it carries responsibilities")
                .isNotEmpty();
        assertThat(crew.services())
                .as("crew cost is the event team's own people, not a purchased capability, "
                        + "so its budget sits as an undecomposed planning package")
                .isEmpty();
    }

    /**
     * Several lanes may share one heading — that is the whole point of the rollup —
     * but the relationship must stay many-to-one, never many-to-many.
     */
    @Test
    void lanesSharingAHeadingStillEachBelongToExactlyOne() {
        assertThat(catalog.workstreams(null))
                .filteredOn(lane -> CostCategoryDefaults.VENUE_AND_PRODUCTION.equals(lane.costCategoryCode()))
                .extracting(WorkstreamDefinition::slug)
                .contains("venue-and-space", "av-production-and-tech");
    }
}
