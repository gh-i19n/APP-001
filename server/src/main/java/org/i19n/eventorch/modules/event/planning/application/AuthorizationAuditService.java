package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.AuthorizationAudit;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.AuthorizationAuditRepository;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/** Writes authorization evidence in its own transaction so denials are retained. */
@Service
@RequiredArgsConstructor
public class AuthorizationAuditService {

    private final AuthorizationAuditRepository repository;
    /** Lazily resolves slugs so the audit writer does not participate in the event-service startup cycle. */
    private final ObjectProvider<EventService> eventService;

    /** Loads event-scoped audit evidence for authorized governance users. */
    @Transactional(readOnly = true)
    public java.util.List<AuthorizationAudit> list(UUID eventId) {
        return repository.findByEventIdOrderByCreatedAtDesc(eventId);
    }

    /** Resolves the event boundary and loads its audit evidence as one use case. */
    @Transactional(readOnly = true)
    public java.util.List<AuthorizationAudit> list(String idOrSlug) {
        return list(eventService.getObject().findEventByIdOrSlug(idOrSlug).getId());
    }

    /** Records one centralized policy decision. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(UUID organizationId, UUID eventId, UUID userId, String action,
                       String decision, String role, String reason) {
        AuthorizationAudit audit = new AuthorizationAudit();
        audit.setOrganizationId(organizationId);
        audit.setEventId(eventId);
        audit.setUserId(userId);
        audit.setAction(action);
        audit.setDecision(decision);
        audit.setRole(role);
        audit.setReason(reason);
        repository.save(audit);
    }
}
