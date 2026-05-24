package org.i19n.eventorch.modules.event.application.extraction.model;

import java.util.List;

public record MissingFieldDetection(
    List<MissingFieldEntry> missingFields,
    List<MissingByPhase> phasedBreakdown,
    int totalMissing,
    int criticalMissing,
    int highMissing
) {

    public static MissingFieldDetection empty() {
        return new MissingFieldDetection(List.of(), List.of(), 0, 0, 0);
    }

    public record MissingFieldEntry(
        String fieldPath,
        String phase,
        String severity,
        String question,
        boolean blocksPlanning,
        boolean blocksCoordination,
        boolean blocksExecution
    ) {}

    public record MissingByPhase(
        String phase,
        List<String> fieldPaths,
        int count
    ) {}
}
