package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialGuardrailStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.UUID;

/**
 * Owns the Concept-stage commercial guardrail use case. It deliberately does
 * not create supplier estimates or Coordination budget lines.
 */
@Service
@RequiredArgsConstructor
public class CommercialGuardrailService {

    private final ApplicationTime applicationTime;

    private static final String ENTITY_TYPE = "COMMERCIAL_GUARDRAIL";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;

    /** Returns the current commercial boundary without creating missing state. */
    @Transactional(readOnly = true)
    public CommercialGuardrail get(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        return commercialPort.findGuardrailByEventId(event.getId())
            .orElseThrow(() -> new NoSuchElementException(
                "No commercial guardrail has been defined for this event."));
    }

    /** Reports whether Concept has a confirmed commercial boundary for gating. */
    @Transactional(readOnly = true)
    public boolean isConfirmed(UUID eventId) {
        return commercialPort.findGuardrailByEventId(eventId)
            .map(CommercialGuardrail::getStatus)
            .filter(status -> status == CommercialGuardrailStatus.CONFIRMED)
            .isPresent();
    }

    /**
     * Creates or edits the Concept guardrail. Confirmed guardrails must be
     * explicitly reopened before their financial boundary can be changed.
     */
    @Transactional
    public CommercialGuardrail save(String eventIdOrSlug, SaveGuardrailCommand command) {
        Event event = requireEvent(eventIdOrSlug);
        validate(command);
        CommercialGuardrail guardrail = commercialPort.findGuardrailByEventId(event.getId())
            .orElseGet(CommercialGuardrail::new);
        if (guardrail.getStatus() == CommercialGuardrailStatus.CONFIRMED) {
            throw new IllegalStateException(
                "Reopen the commercial guardrail before changing a confirmed Concept boundary.");
        }
        guardrail.setEventId(event.getId());
        guardrail.setCurrency(command.currency().trim().toUpperCase(Locale.ROOT));
        guardrail.setTargetAmount(command.targetAmount());
        guardrail.setCeilingAmount(command.ceilingAmount());
        guardrail.setAssumptions(trimToNull(command.assumptions()));
        guardrail.setStatus(CommercialGuardrailStatus.DRAFT);
        CommercialGuardrail saved = commercialPort.saveGuardrail(guardrail);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "COMMERCIAL_GUARDRAIL_SAVED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Commercial guardrail saved",
            null
        );
        return saved;
    }

    /** Confirms the guardrail that will be included in the Concept baseline. */
    @Transactional
    public CommercialGuardrail confirm(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        CommercialGuardrail guardrail = commercialPort.findGuardrailByEventId(event.getId())
            .orElseThrow(() -> new IllegalStateException(
                "Define the commercial guardrail before confirming it."));
        guardrail.setStatus(CommercialGuardrailStatus.CONFIRMED);
        guardrail.setConfirmedAt(applicationTime.now());
        CommercialGuardrail saved = commercialPort.saveGuardrail(guardrail);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "COMMERCIAL_GUARDRAIL_CONFIRMED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Commercial guardrail confirmed for Concept approval",
            null
        );
        return saved;
    }

    /**
     * Reopens only the guardrail, preserving its history in Activity. A later
     * Concept-amendment integration will require the broader governed change.
     */
    @Transactional
    public CommercialGuardrail reopen(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        CommercialGuardrail guardrail = commercialPort.findGuardrailByEventId(event.getId())
            .orElseThrow(() -> new NoSuchElementException(
                "No commercial guardrail has been defined for this event."));
        guardrail.setStatus(CommercialGuardrailStatus.DRAFT);
        guardrail.setConfirmedAt(null);
        CommercialGuardrail saved = commercialPort.saveGuardrail(guardrail);
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            "COMMERCIAL_GUARDRAIL_REOPENED",
            ENTITY_TYPE,
            saved.getId(),
            tenantContext.getUserId(),
            "Commercial guardrail reopened for amendment",
            null
        );
        return saved;
    }

    /** Enforces a usable currency and a non-negative target below the ceiling. */
    private void validate(SaveGuardrailCommand command) {
        if (command.currency() == null || command.currency().isBlank()) {
            throw new IllegalArgumentException("Currency is required.");
        }
        if (command.ceilingAmount() == null
            || command.ceilingAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Commercial ceiling must be greater than zero.");
        }
        if (command.targetAmount() != null
            && command.targetAmount().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Commercial target cannot be negative.");
        }
        if (command.targetAmount() != null
            && command.targetAmount().compareTo(command.ceilingAmount()) > 0) {
            throw new IllegalArgumentException(
                "Commercial target cannot exceed the approved ceiling.");
        }
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Converts blank optional text to null at the application boundary. */
    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Input required to define the Concept commercial boundary. */
    public record SaveGuardrailCommand(
        String currency,
        BigDecimal targetAmount,
        BigDecimal ceilingAmount,
        String assumptions
    ) {}
}
