package org.i19n.eventorch.modules.event.intake.interfaces.dto;

import java.util.UUID;

public record BriefIngestionResponse(
    UUID planId,
    UUID documentId,
    int versionNumber,
    String eventName,
    String eventSlug
) {}
