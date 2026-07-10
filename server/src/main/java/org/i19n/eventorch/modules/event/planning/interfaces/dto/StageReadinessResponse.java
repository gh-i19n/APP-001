package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;

import java.util.List;

/**
 * Gate readiness for one lifecycle stage. {@code evaluated} is false for
 * stages that have no canonical readiness engine yet — their gates are manual.
 */
public record StageReadinessResponse(
    EventStage stage,
    StageStatus status,
    boolean evaluated,
    boolean ready,
    List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups
) {}
