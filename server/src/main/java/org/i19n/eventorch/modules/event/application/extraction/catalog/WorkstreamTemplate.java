package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;

public record WorkstreamTemplate(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority
) {}
