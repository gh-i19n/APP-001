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
     * The reverse direction: a seeded code with no matching capability would be
     * unreachable by the backfill and, until a workstream is mapped to it, unusable.
     */
    @Test
    void theMigrationSeedsNoCodeWithoutAMatchingCapability() throws IOException {
        String migration = readMigration();
        long seededCodes = migration.lines()
                .filter(line -> line.contains("', NULL, '"))
                .count();
        assertThat(seededCodes)
                .as("seeded system categories must correspond exactly to the legacy capabilities")
                .isEqualTo(EventCapability.values().length);

        Arrays.stream(EventCapability.values())
                .forEach(capability -> assertThat(migration).contains("'" + capability.name() + "'"));
    }

    private String readMigration() throws IOException {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(MIGRATION)) {
            assertThat(stream).as("migration %s must be on the classpath", MIGRATION).isNotNull();
            return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
