package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.util.List;

public interface EventPlanningCatalog {

    EventType eventType();

    /**
     * Full workstream tree for this subtype — all services included, conditions unevaluated.
     * Use this for catalog browsing (e.g. the services modal) and for lookup maps.
     */
    List<WorkstreamDefinition> workstreams(String subtypeName);

    /**
     * Workstream tree with conditional services filtered against the brief normalization.
     * Use this for plan generation — only services whose conditions are satisfied are included.
     */
    List<WorkstreamDefinition> resolvedWorkstreams(String subtypeName, CorporateEventNormalization normalization);

    List<RiskTemplate> defaultRisks(String subtypeName);

    /**
     * Flattens a workstream tree into a list of {@link EventCatalogEntry} objects, injecting
     * the parent workstream slug onto each entry. This adapts the hierarchy for persistence
     * and normalization code that still consumes a flat service list.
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
