package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record CreateReviewLinkRequest(
    @NotEmpty List<@Email String> clientEmails
) {}
