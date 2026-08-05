package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

/**
 * Describes internal work the event team does itself, owned by a capability.
 *
 * A task is the counterpart to {@link EventCatalogEntry}: that is work bought
 * from a provider, this is work the team performs. Neither contains the other —
 * they are siblings under a capability. Procuring a spokesperson is a service;
 * prepping that spokesperson is a task, and the two proceed independently.
 *
 * A task has no provider, contract, or supplier lifecycle. It starts unassigned
 * and may later be assigned to a planner, at which point My Work projects it for
 * that person — the one place a task and a service ever meet.
 *
 * Renamed from {@code ResponsibilityDefinition}, and deliberately distinct from
 * the {@code ServiceTask} entity, which is a vendor-side checklist item hanging
 * off a single service.
 */
public record TaskDefinition(
    String slug,
    String title,
    String description,
    String suggestedOwnerRole,
    Priority priority,
    String sourceType
) {}
