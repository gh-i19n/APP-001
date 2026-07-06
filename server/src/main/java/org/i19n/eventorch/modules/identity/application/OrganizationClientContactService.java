package org.i19n.eventorch.modules.identity.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.domain.model.OrganizationClientContact;
import org.i19n.eventorch.modules.identity.infrastructure.OrganizationClientContactRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrganizationClientContactService {

    private final OrganizationClientContactRepository contactRepository;

    @Transactional(readOnly = true)
    public List<OrganizationClientContact> list(UUID organizationId) {
        return contactRepository.findByOrganizationIdOrderByNameAsc(organizationId);
    }

    @Transactional
    public OrganizationClientContact add(
        UUID organizationId,
        String name,
        String email,
        String role
    ) {
        String normalizedEmail = email.trim().toLowerCase();
        if (contactRepository.existsByOrganizationIdAndEmailIgnoreCase(
            organizationId,
            normalizedEmail
        )) {
            throw new IllegalArgumentException(
                "A client contact with this email already exists."
            );
        }

        OrganizationClientContact contact = new OrganizationClientContact();
        contact.setOrganizationId(organizationId);
        contact.setName(name.trim());
        contact.setEmail(normalizedEmail);
        contact.setRole(role == null || role.isBlank() ? null : role.trim());
        return contactRepository.save(contact);
    }

    @Transactional
    public void remove(UUID organizationId, UUID contactId) {
        OrganizationClientContact contact = contactRepository
            .findByIdAndOrganizationId(contactId, organizationId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Client contact not found: " + contactId
            ));
        contactRepository.delete(contact);
    }
}
