package org.i19n.eventorch.modules.event.interfaces.dto;

public record EscalateIssueRequest(
    String clientEmail,
    String clientName
) {}
