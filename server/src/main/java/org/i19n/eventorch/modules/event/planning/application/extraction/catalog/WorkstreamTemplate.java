package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

public record WorkstreamTemplate(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority
) {}
