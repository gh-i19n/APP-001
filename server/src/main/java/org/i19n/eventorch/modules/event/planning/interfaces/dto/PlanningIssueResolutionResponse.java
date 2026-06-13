package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

public record PlanningIssueResolutionResponse(
    PlanningIssueResponse issue,
    List<PlanPatchResponse> appliedPatches,
    long remainingOpenIssues,
    String message
) {}
