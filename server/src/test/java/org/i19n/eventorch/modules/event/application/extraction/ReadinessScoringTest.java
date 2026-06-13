package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReadinessScoringTest {

    private final CorporatePlanGenerationService service =
        new CorporatePlanGenerationService(
            null, null, null, null, null, null, null, null, null, null, null, null, null, null);

    @Test
    void readinessStartsAtZeroAtGeneration() {
        // A freshly generated plan has nothing scoped; live readiness is derived from
        // service progress at read time, not a generation-time fact-counting heuristic.
        var scores = service.buildReadinessScores(
            normalization("Leadership Summit", List.of("2026-06-15"), 300, "Drive alignment"));
        assertThat(scores.planning().score()).isZero();
        assertThat(scores.planning().status()).isEqualTo("NOT_READY");
    }

    @Test
    void coordinationAndExecutionAreZeroAndNotReady() {
        var scores = service.buildReadinessScores(
            normalization("Event", List.of("2026-01-01"), 100, "Goal"));
        assertThat(scores.coordination().score()).isZero();
        assertThat(scores.coordination().status()).isEqualTo("NOT_READY");
        assertThat(scores.execution().score()).isZero();
        assertThat(scores.execution().status()).isEqualTo("NOT_READY");
    }

    @Test
    void planningMissingFieldsListsAbsentCoreFacts() {
        var scores = service.buildReadinessScores(normalization(null, null, null, null));
        assertThat(scores.planning().missingCriticalFields())
            .contains("eventName", "eventDate", "expectedAttendance", "primaryObjective");
    }

    @Test
    void planningMissingFieldsExcludesPresentCoreFacts() {
        var scores = service.buildReadinessScores(
            normalization("Leadership Summit", List.of("2026-06-15"), 300, "Drive alignment"));
        assertThat(scores.planning().missingCriticalFields()).isEmpty();
    }

    private static CorporateEventNormalization normalization(
        String eventName,
        List<String> dates,
        Integer attendance,
        String primaryObjective
    ) {
        return new CorporateEventNormalization(
            eventName != null || dates != null
                ? new CorporateEventNormalization.EventIdentity(eventName, null, dates, null, null, null)
                : null,
            primaryObjective != null
                ? new CorporateEventNormalization.Objectives(primaryObjective, List.of(), List.of(), null)
                : null,
            attendance != null
                ? new CorporateEventNormalization.Audience(attendance, null, null, List.of(), null, null)
                : null,
            List.of(), null, null, null, List.of(), null, null, null, null, null, null,
            null, null, null, null, List.of(), List.of(), List.of(), List.of(), null
        );
    }
}
