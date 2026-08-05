package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;

import java.util.List;

/**
 * The deterministic vocabulary of what an event family can contain.
 *
 * A catalog states what is <em>possible</em>, never what is chosen: under
 * ADR-019 the budget estimate decides once, from the Understanding, which of
 * this vocabulary a given event actually needs.
 */
public interface EventPlanningCatalog {

    /** Identifies the event family supported by this catalog. */
    EventType eventType();

    /**
     * Everything this subtype can contain, grouped by capability.
     *
     * <p>Each capability carries its purchasable services and the internal
     * tasks the team performs under it. This replaced the workstream tree: the
     * lane layer sat between the budget's headings and the work, disagreeing
     * with both.
     */
    List<CapabilityPlan> capabilities(String subtypeName);

    /** Returns risks associated with missing externally delivered event services. */
    List<RiskTemplate> defaultRisks(String subtypeName);

    /** Flattens capability services for persistence and generation. */
    static List<EventCatalogEntry> toEntries(List<CapabilityPlan> capabilities) {
        return capabilities.stream()
            .flatMap(cap -> cap.services().stream()
                .map(s -> new EventCatalogEntry(
                    s.slug(), cap.capability(), s.displayName(), s.category(),
                    s.defaultPriority(), s.defaultTiming(), s.defaultStatus(),
                    s.requiredPhase(), s.defaultOwnerRole(), s.riskIfMissing(),
                    s.dependsOnSlugs(), s.durationDays(), s.finishByOffsetDays())))
            .toList();
    }
}
