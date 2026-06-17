package org.i19n.eventorch.modules.identity.interfaces.dto;

import org.i19n.eventorch.modules.identity.domain.model.OrganizationClientContact;

import java.util.UUID;

public record OrganizationClientContactResponse(
    UUID id,
    String name,
    String email,
    String role
) {
    public static OrganizationClientContactResponse from(
        OrganizationClientContact contact
    ) {
        return new OrganizationClientContactResponse(
            contact.getId(),
            contact.getName(),
            contact.getEmail(),
            contact.getRole()
        );
    }
}
