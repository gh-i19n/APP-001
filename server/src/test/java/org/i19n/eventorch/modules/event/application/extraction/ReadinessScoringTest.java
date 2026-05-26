package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReadinessScoringTest {

    private final CorporatePlanGenerationService service =
        new CorporatePlanGenerationService(null, null, null, null, null, null, null, null, null, null, null);

    @Test
    void baselineScoreWhenNormalizationIsNull() {
        var scores = service.buildReadinessScores(null);
        assertThat(scores.planning().score()).isEqualTo(40);
        assertThat(scores.planning().status()).isEqualTo("NOT_READY");
    }

    @Test
    void baselineScoreWhenNormalizationHasNoFields() {
        var normalization = normalization(null, null, null, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().score()).isEqualTo(40);
        assertThat(scores.planning().status()).isEqualTo("NOT_READY");
    }

    @Test
    void addsPointsForEventName() {
        var normalization = normalization("Leadership Summit", null, null, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().score()).isEqualTo(55);
    }

    @Test
    void addsPointsForEventNameAndDates() {
        var normalization = normalization("Leadership Summit", List.of("2026-06-15"), null, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().score()).isEqualTo(70);
    }

    @Test
    void addsPointsForAttendance() {
        var normalization = normalization("Leadership Summit", List.of("2026-06-15"), 300, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().score()).isEqualTo(85);
        assertThat(scores.planning().status()).isEqualTo("READY_WITH_MINOR_GAPS");
    }

    @Test
    void fullScoreWhenAllFieldsPresent() {
        var normalization = normalization("Leadership Summit", List.of("2026-06-15"), 300, "Drive alignment");
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().score()).isEqualTo(100);
        assertThat(scores.planning().status()).isEqualTo("READY_WITH_MINOR_GAPS");
    }

    @Test
    void partiallyReadyAt60() {
        var normalization = normalization("Leadership Summit", List.of("2026-06-15"), null, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().status()).isEqualTo("PARTIALLY_READY");
    }

    @Test
    void coordinationAndExecutionAreAlwaysNotReady() {
        var normalization = normalization("Event", List.of("2026-01-01"), 100, "Goal");
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.coordination().score()).isEqualTo(25);
        assertThat(scores.coordination().status()).isEqualTo("NOT_READY");
        assertThat(scores.execution().score()).isEqualTo(10);
        assertThat(scores.execution().status()).isEqualTo("NOT_READY");
    }

    @Test
    void planningMissingFieldsListIncludesAbsentFields() {
        var normalization = normalization(null, null, null, null);
        var scores = service.buildReadinessScores(normalization);
        assertThat(scores.planning().missingCriticalFields())
            .contains("eventName", "eventDate", "expectedAttendance", "primaryObjective");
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
