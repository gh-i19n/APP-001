package org.i19n.eventorch.modules.event.interfaces.dto;

import java.util.UUID;

public record BriefIngestionResponse(UUID planId, UUID documentId, int versionNumber) {}
