package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import java.util.Map;

public record ResolveIssueRequest(
    @NotNull Map<String, Object> answer,
    boolean applyToEventDetails
) {}
