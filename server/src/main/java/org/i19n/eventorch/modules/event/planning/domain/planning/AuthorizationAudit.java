package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/** Append-only record of a lifecycle authorization decision. */
@Entity
@Table(name = "authorization_audits")
@Getter
@Setter
@NoArgsConstructor
public class AuthorizationAudit extends BaseEntity {

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "event_id")
    private UUID eventId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 80)
    private String action;

    @Column(nullable = false, length = 10)
    private String decision;

    @Column(length = 80)
    private String role;

    @Column(length = 160)
    private String reason;
}
