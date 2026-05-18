package org.i19n.eventorch.modules.event.application.risk;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.UUID;

@Getter
@RequiredArgsConstructor
public class RiskAssessment {

    private final UUID id;
    private final String type;
    private final String message;
    private final String severity;
    private final List<UUID> affectedServiceIds;
    private final String recommendation;
}
