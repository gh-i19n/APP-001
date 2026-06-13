package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.planning.domain.enums.DependencyType;

import java.util.UUID;

public record CreatePlanningDependencyRequest(
    @NotNull UUID upstreamServiceId,
    @NotNull UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean isBlocking,
    int lagDays,
    boolean critical,
    String reason
) {}
