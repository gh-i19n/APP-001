package org.i19n.eventorch.modules.event.application;

import org.i19n.eventorch.modules.event.domain.DependencyType;

record PlanDependencyTemplate(
    String upstreamKey,
    String downstreamKey,
    DependencyType dependencyType,
    boolean blocking,
    int lagDays
) {}
