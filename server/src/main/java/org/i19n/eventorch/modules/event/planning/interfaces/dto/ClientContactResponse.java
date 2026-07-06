package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;

import java.time.Instant;
import java.util.UUID;

public record ClientContactResponse(UUID id, String name, String email, String role, Instant createdAt) {

    public static ClientContactResponse from(EventClientContact c) {
        return new ClientContactResponse(c.getId(), c.getName(), c.getEmail(), c.getRole(), c.getCreatedAt());
    }
}
