package org.i19n.eventorch.modules.event.interfaces.dto;

public record EscalateMissingFieldRequest(
    String clientEmail,
    String clientName,
    String answerSchemaJson
) {}
