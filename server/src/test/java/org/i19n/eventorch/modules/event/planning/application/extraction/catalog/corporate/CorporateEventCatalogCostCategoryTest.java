package org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.CapabilityPlan;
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
 * Holds the control-account model together now that a capability <em>is</em> the
 * chart-of-accounts heading.
 *
 * <p>Most of what this class used to police no longer exists as a failure mode.
 * It guarded the lane-to-heading mapping: thirteen lanes mapped onto nine
 * headings many-to-one, so a lane could be added with no heading (its money
 * rolling up nowhere) or a heading left with no lane (holding budget nothing
 * could spend — the defect that started the refactor). Both were bugs of the
 * mapping itself, and collapsing the two levels into one removed the mapping
 * rather than fixing it.
 *
 * <p>What is still worth asserting is that the catalog covers the seven
 * capabilities: a heading with nothing under it would leave money filed where no
 * work reports.
 */
class CorporateEventCatalogCostCategoryTest {

    private final CorporateEventCatalog catalog = new CorporateEventCatalog();

    /** Every capability the catalog can generate, across the shared set and all subtypes. */
    private List<CapabilityPlan> allCapabilities() {
        return Stream.concat(
                        Stream.of((String) null),
                        Arrays.stream(CorporateEventSubtype.values()).map(Enum::name))
                .flatMap(subtype -> catalog.capabilities(subtype).stream())
                .toList();
    }

    /**
     * Every capability carries work of some kind. A capability holding neither a
     * service nor a task would render as an empty section in the Master Plan and
     * would accept budget that nothing reports against.
     */
    @Test
    void everyCapabilityCarriesServicesOrTasks() {
        assertThat(allCapabilities())
                .allSatisfy(plan -> assertThat(plan.isEmpty())
                        .as("capability '%s' defines neither services nor tasks, so money filed "
                                + "under it would have no work reporting against it", plan.capability())
                        .isFalse());
    }

    /**
     * The chart of accounts and the catalog must agree on the whole set. A
     * capability the catalog never produces is a heading a planner can file money
     * under while no work ever appears there.
     */
    @Test
    void everyCapabilityInTheEnumIsCoveredByTheCatalog() {
        Set<EventCapability> covered = allCapabilities().stream()
                .map(CapabilityPlan::capability)
                .collect(Collectors.toSet());

        assertThat(Arrays.asList(EventCapability.values()))
                .allSatisfy(capability -> assertThat(covered)
                        .as("capability '%s' is absent from the catalog, so budget filed under it "
                                + "would have no work able to spend it", capability)
                        .contains(capability));
    }

    /**
     * Team &amp; Delivery is the one capability that is deliberately task-only:
     * crew and closeout are the event team's own work, not a purchased capability.
     * This is a correct state the UI must render as normal, so it is asserted
     * rather than left as an accident of the catalog's contents.
     */
    @Test
    void teamAndDeliveryIsTaskOnlyWithNoPurchasedServices() {
        CapabilityPlan teamAndDelivery = catalog.capabilities(null).stream()
                .filter(plan -> plan.capability() == EventCapability.TEAM_AND_DELIVERY)
                .findFirst()
                .orElseThrow();

        assertThat(teamAndDelivery.tasks())
                .as("crew and closeout are real internal work and must be generated")
                .isNotEmpty();
        assertThat(teamAndDelivery.services())
                .as("crew cost is the event team's own people, not a purchased capability, "
                        + "so its budget sits as an undecomposed planning package")
                .isEmpty();
    }

    /**
     * A service belongs to exactly one capability. Two capabilities claiming the
     * same service slug would put one piece of work under two headings, which is
     * the many-to-many ambiguity this model exists to remove.
     */
    @Test
    void noServiceSlugIsClaimedByTwoCapabilities() {
        List<String> slugs = catalog.capabilities(null).stream()
                .flatMap(plan -> plan.services().stream())
                .map(service -> service.slug())
                .toList();

        assertThat(slugs).doesNotHaveDuplicates();
    }
}
