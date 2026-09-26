package org.i19n.eventorch.modules.event.planning.interfaces.dto;

public record PlanningIssueEscalationPublicData(
    String eventName,
    String question,
    String reason,
    String answerSchemaJson,
    String tokenStatus,
    boolean expired,
    boolean closed
) {}
