package org.i19n.eventorch.modules.event.application.plan.model;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;

import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class PlanGeneratedDependency {

    private final UUID id;
    private final UUID upstreamServiceId;
    private final UUID downstreamServiceId;
    private final DependencyType dependencyType;
    private final boolean blocking;
    private final int lagDays;
    private final boolean created;
}
