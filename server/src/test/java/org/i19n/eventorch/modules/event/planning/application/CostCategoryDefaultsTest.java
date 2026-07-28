package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Guards the contract that makes the chart of accounts safe to migrate onto.
 *
 * The seeded {@code cost_categories} codes were deliberately chosen to match the
 * legacy {@link EventCapability} constants, so historical
 * {@code budget_lines.capability_type} values map across one-to-one with nothing
 * to guess. That guarantee is easy to break by accident — add an enum constant
 * and forget the seed, and budget lines carrying it would silently have no
 * control account to report under.
 *
 * The test suite runs on H2 with Flyway disabled and Hibernate create-drop, so
 * the seed rows do not exist at runtime here. These assertions therefore read the
 * migration source directly; that is the only place the seeded set is stated.
 */
class CostCategoryDefaultsTest {

    private static final String MIGRATION = "db/migration/V115__cost_categories.sql";

    @Test
    void everyLegacyCapabilityTranslatesToACode() {
        for (EventCapability capability : EventCapability.values()) {
            assertThat(CostCategoryDefaults.forLegacyCapability(capability))
                    .as("capability %s must translate to a chart-of-accounts code", capability)
                    .isEqualTo(capability.name());
        }
    }

    /**
     * A line that never carried a capability has no known control account. Guessing
     * one would file real money under the wrong heading, so null must stay null
     * rather than collapsing into a catch-all bucket.
     */
    @Test
    void anAbsentCapabilityStaysAbsent() {
        assertThat(CostCategoryDefaults.forLegacyCapability(null)).isNull();
    }

    @Test
    void everyLegacyCapabilityIsSeededByTheMigration() throws IOException {
        String migration = readMigration();
        for (EventCapability capability : EventCapability.values()) {
            assertThat(migration)
                    .as("V115 must seed a cost category for capability %s, "
                            + "or budget lines carrying it backfill to nothing", capability)
                    .contains("'" + capability.name() + "'");
        }
    }

    /**
     * The reverse direction: every surviving capability must still be seeded.
     *
     * <p>V115 is an applied migration and can never be edited, so it still seeds
     * the two capabilities the model later retired (EVENT_DEFINITION and
     * COMMERCIAL_AND_PROCUREMENT). V122 deactivates those rows rather than
     * deleting them, because historical budgets still report against them. The
     * count is therefore no longer an identity — what must hold is that no
     * *surviving* capability is missing a seeded row.
     */
    @Test
    void theMigrationSeedsEverySurvivingCapability() throws IOException {
        String migration = readMigration();

        Arrays.stream(EventCapability.values())
                .forEach(capability -> assertThat(migration)
                        .as("V115 must seed a cost category for surviving capability %s", capability)
                        .contains("'" + capability.name() + "'"));
    }

    /** The retired codes are deactivated by V122, never dropped. */
    @Test
    void retiredCapabilitiesAreDeactivatedRatherThanDeleted() throws IOException {
        String retirement = readMigrationNamed(
                "db/migration/V122__capability_service_task_model.sql");

        assertThat(retirement)
                .as("a retired control account must stay readable for historical reporting")
                .contains("SET active = FALSE")
                .contains("EVENT_DEFINITION")
                .contains("COMMERCIAL_AND_PROCUREMENT");
        assertThat(retirement)
                .as("deleting the row would make old figures unreadable")
                .doesNotContain("DELETE FROM eventorch.cost_categories");
    }

    private String readMigration() throws IOException {
        return readMigrationNamed(MIGRATION);
    }

    private String readMigrationNamed(String path) throws IOException {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(path)) {
            assertThat(stream).as("migration %s must be on the classpath", path).isNotNull();
            return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
