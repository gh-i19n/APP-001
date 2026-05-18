package org.i19n.eventorch.modules.event.interfaces.dto;

import jakarta.validation.constraints.NotNull;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;

import java.util.UUID;

public record CreateDependencyRequest(
    @NotNull UUID upstreamServiceId,
    @NotNull UUID downstreamServiceId,
    DependencyType dependencyType,
    boolean isBlocking,
    int lagDays,
    Boolean critical,
    String reason
) {
}
