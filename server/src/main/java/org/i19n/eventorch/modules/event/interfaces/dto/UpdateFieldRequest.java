package org.i19n.eventorch.modules.event.interfaces.dto;

public record UpdateFieldRequest(
    String fieldPath,
    String resolvedValue
) {}
