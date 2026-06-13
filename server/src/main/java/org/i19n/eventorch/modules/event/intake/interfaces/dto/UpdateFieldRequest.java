package org.i19n.eventorch.modules.event.intake.interfaces.dto;

public record UpdateFieldRequest(
    String fieldPath,
    String resolvedValue
) {}
