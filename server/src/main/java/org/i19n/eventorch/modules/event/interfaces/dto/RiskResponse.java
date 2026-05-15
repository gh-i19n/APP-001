package org.i19n.eventorch.modules.event.interfaces.dto;

import java.util.List;
import java.util.UUID;

public record RiskResponse(
    UUID id,
    String category,
    String description,
    String severity,
    List<UUID> relatedServiceIds,
    String suggestedAction
) {}