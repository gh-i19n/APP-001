package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.util.List;

public record UpdateServiceRequirementRequest(
    String serviceName,
    String category,
    ServiceRequirementStatus status,
    Priority priority,
    PhaseScope requiredPhase,
    ServiceTiming timing,
    String workstreamId,
    String description,
    String riskIfMissing,
    String suggestedOwnerRole,
    PlanningPlanGeneration.ServiceOwnerDef owner,
    PlanningPlanGeneration.ServiceProviderDef provider,
    PlanningPlanGeneration.ServiceScopeDef scope,
    List<PlanningPlanGeneration.ServiceRequirementDef> requirements,
    List<PlanningPlanGeneration.ServiceDeliverableDef> deliverables,
    List<PlanningPlanGeneration.ServiceConstraintDef> constraints
) {}
