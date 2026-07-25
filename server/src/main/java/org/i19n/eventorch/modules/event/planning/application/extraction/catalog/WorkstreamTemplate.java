package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

/**
 * A delivery lane the catalog can generate, before any event's detail is applied.
 *
 * The lane is the control account in the budget model: it is where money is
 * baselined and where variance becomes somebody's responsibility. That is why it
 * carries {@code costCategoryCode} — the chart-of-accounts heading this lane
 * reports under. Several lanes may share one heading (venue operations and
 * production both report under Venue & Production), but a lane belongs to exactly
 * one, so a cost can never be attributed two ways.
 */
public record WorkstreamTemplate(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority,
    String costCategoryCode
) {}
