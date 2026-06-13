package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

public record ConvertOpenItemToRiskRequest(
    String riskDescription,
    String likelihood,
    String impact,
    String mitigation,
    List<String> linkedServiceIds
) {}
