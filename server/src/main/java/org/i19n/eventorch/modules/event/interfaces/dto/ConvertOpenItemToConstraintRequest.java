package org.i19n.eventorch.modules.event.interfaces.dto;

import java.util.UUID;

public record ConvertOpenItemToConstraintRequest(
    UUID targetServiceId,
    String constraintDescription,
    String constraintType,
    String constraintSeverity
) {}
