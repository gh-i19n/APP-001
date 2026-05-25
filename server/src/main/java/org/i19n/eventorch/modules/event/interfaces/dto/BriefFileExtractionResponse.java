package org.i19n.eventorch.modules.event.interfaces.dto;

public record BriefFileExtractionResponse(
    String filename,
    String extension,
    String text
) {}
