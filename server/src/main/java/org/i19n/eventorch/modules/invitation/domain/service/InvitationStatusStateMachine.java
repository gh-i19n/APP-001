package org.i19n.eventorch.modules.invitation.domain.service;

import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Domain service that encodes the provider invitation lifecycle.
 * Mirrors {@code ServiceStatusStateMachine} — positive-sense
 * {@link #isValidTransition(InvitationStatus, InvitationStatus)}.
 * <pre>
 *   PENDING → {ACCEPTED, DECLINED, EXPIRED, CANCELLED}
 *   ACCEPTED, DECLINED, EXPIRED, CANCELLED → terminal
 * </pre>
 */
@Component
public class InvitationStatusStateMachine {

    private static final Map<InvitationStatus, Set<InvitationStatus>> TRANSITIONS = Map.of(
        InvitationStatus.PENDING, Set.of(
            InvitationStatus.ACCEPTED,
            InvitationStatus.DECLINED,
            InvitationStatus.EXPIRED,
            InvitationStatus.CANCELLED
        ),
        InvitationStatus.ACCEPTED,  Set.of(),
        InvitationStatus.DECLINED,  Set.of(),
        InvitationStatus.EXPIRED,   Set.of(),
        InvitationStatus.CANCELLED, Set.of()
    );

    public Set<InvitationStatus> getAllowedTransitions(InvitationStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of());
    }

    public boolean isValidTransition(InvitationStatus current, InvitationStatus target) {
        return getAllowedTransitions(current).contains(target);
    }

    public String allowedList(InvitationStatus current) {
        return TRANSITIONS.getOrDefault(current, Set.of()).stream()
                          .map(Enum::name)
                          .collect(Collectors.joining(", "));
    }
}
