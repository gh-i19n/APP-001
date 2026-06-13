package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventClientContactService {

    private final EventClientContactRepository contactRepository;
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public List<EventClientContact> listForEvent(UUID eventId) {
        assertEventAccess(eventId);
        return contactRepository.findByEventIdOrderByCreatedAtAsc(eventId);
    }

    @Transactional
    public EventClientContact add(UUID eventId, String name, String email, String role) {
        assertEventAccess(eventId);
        EventClientContact contact = new EventClientContact();
        contact.setEventId(eventId);
        contact.setName(name);
        contact.setEmail(email);
        contact.setRole(role);
        return contactRepository.save(contact);
    }

    @Transactional
    public EventClientContact update(UUID eventId, UUID contactId, String name, String email, String role) {
        EventClientContact contact = contactRepository.findByIdAndEventId(contactId, eventId)
            .orElseThrow(() -> new IllegalArgumentException("Client contact not found: " + contactId));
        if (name != null) contact.setName(name);
        if (email != null) contact.setEmail(email);
        if (role != null) contact.setRole(role);
        return contactRepository.save(contact);
    }

    @Transactional
    public void remove(UUID eventId, UUID contactId) {
        contactRepository.deleteByIdAndEventId(contactId, eventId);
    }

    private void assertEventAccess(UUID eventId) {
        eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }
}
