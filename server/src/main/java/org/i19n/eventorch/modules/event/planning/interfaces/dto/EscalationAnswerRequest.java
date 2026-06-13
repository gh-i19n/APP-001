package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.Map;

public record EscalationAnswerRequest(
    Map<String, Object> answer
) {}
