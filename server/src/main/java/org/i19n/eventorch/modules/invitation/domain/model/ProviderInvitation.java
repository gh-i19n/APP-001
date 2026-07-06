package org.i19n.eventorch.modules.invitation.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.invitation.domain.enums.InvitationStatus;
import org.i19n.eventorch.modules.invitation.domain.enums.MessagingChannel;
import org.i19n.eventorch.modules.invitation.domain.exception.InvalidInvitationTransitionException;
import org.i19n.eventorch.modules.invitation.domain.service.InvitationStatusStateMachine;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "provider_invitations")
@Getter
@Setter
@NoArgsConstructor
public class ProviderInvitation extends TenantAwareEntity {

    @Column(name = "service_id")
    private UUID serviceId;

    @Column(name = "service_requirement_id")
    private UUID serviceRequirementId;

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(nullable = false, length = 64, unique = true)
    private String token;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvitationStatus status = InvitationStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MessagingChannel channel;

    @Column(name = "phone_snapshot", nullable = false, length = 30)
    private String phoneSnapshot;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "responded_at")
    private Instant respondedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Version
    private Long version;

    /**
     * Record the provider's response. The transition is validated by the state machine.
     */
    public void respond(InvitationStatus target, InvitationStatusStateMachine machine, Instant now) {
        if (target != InvitationStatus.ACCEPTED && target != InvitationStatus.DECLINED) {
            throw new InvalidInvitationTransitionException(
                "respond(...) only accepts ACCEPTED or DECLINED; got " + target);
        }
        transitionTo(target, machine);
        this.respondedAt = now;
    }

    /**
     * Used when the linked service detaches the provider while still pending.
     */
    public void cancel(InvitationStatusStateMachine machine) {
        transitionTo(InvitationStatus.CANCELLED, machine);
    }

    /**
     * Used by the expiry sweep when {@link #expiresAt} is in the past.
     */
    public void expire(InvitationStatusStateMachine machine) {
        transitionTo(InvitationStatus.EXPIRED, machine);
    }

    private void transitionTo(InvitationStatus target, InvitationStatusStateMachine machine) {
        if (!machine.isValidTransition(this.status, target)) {
            throw new InvalidInvitationTransitionException(
                "Cannot transition invitation from " + this.status + " to " + target
                    + ". Allowed: " + machine.allowedList(this.status));
        }
        this.status = target;
    }
}
