package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import tools.jackson.databind.JsonNode;

import java.util.Map;

public record PatchUobSectionRequest(
    String sectionKey,
    Map<String, JsonNode> fields
) {}
