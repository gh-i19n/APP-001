package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.util.List;

public interface EventPlanningCatalog {

    /** Identifies the event family supported by this external service catalog. */
    EventType eventType();

    /**
     * Full external-service workstream tree for this subtype. Internal
     * responsibilities and tasks are not valid catalog members.
     */
    List<WorkstreamDefinition> workstreams(String subtypeName);

    /**
     * External-service workstreams filtered against approved brief evidence.
     */
    List<WorkstreamDefinition> resolvedWorkstreams(String subtypeName, CorporateEventNormalization normalization);

    /** Returns risks associated with missing externally delivered event services. */
    List<RiskTemplate> defaultRisks(String subtypeName);

    /**
     * Flattens external-service workstreams for persistence and generation.
     */
    static List<EventCatalogEntry> toEntries(List<WorkstreamDefinition> workstreams) {
        return workstreams.stream()
            .flatMap(ws -> ws.services().stream()
                .map(s -> new EventCatalogEntry(
                    s.slug(), ws.slug(), s.displayName(), s.category(),
                    s.defaultPriority(), s.defaultTiming(), s.defaultStatus(),
                    s.requiredPhase(), s.defaultOwnerRole(), s.riskIfMissing(),
                    s.dependsOnSlugs(), s.durationDays(), s.finishByOffsetDays())))
            .toList();
    }
}
