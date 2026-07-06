package org.i19n.eventorch.modules.event.planning.interfaces.dto;

public record EscalateIssueRequest(
    String clientEmail,
    String clientName
) {}
