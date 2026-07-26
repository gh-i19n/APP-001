package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.util.List;

public interface EventPlanningCatalog {

    /** Identifies the event family supported by this external service catalog. */
    EventType eventType();

    /**
     * Full external-service workstream tree for this subtype. Internal
     * responsibilities and tasks are not valid catalog members.
     *
     * <p>This is the only view of the catalog. There is deliberately no
     * brief-filtered variant: under ADR-019 the catalog offers the whole
     * vocabulary and the budget estimate decides, once, which of it this event
     * needs. The retired {@code resolvedWorkstreams(...)} gate is preserved
     * under {@code depricated/} with the reasoning.
     */
    List<WorkstreamDefinition> workstreams(String subtypeName);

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
