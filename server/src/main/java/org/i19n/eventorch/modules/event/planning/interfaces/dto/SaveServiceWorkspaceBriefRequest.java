package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.NotBlank;

public record SaveServiceWorkspaceBriefRequest(@NotBlank String briefJson) {}

