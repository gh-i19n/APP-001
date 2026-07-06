package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import tools.jackson.databind.JsonNode;

import java.util.Map;

public record PatchBigIdeaDraftRequest(
    Map<String, JsonNode> fields
) {}
