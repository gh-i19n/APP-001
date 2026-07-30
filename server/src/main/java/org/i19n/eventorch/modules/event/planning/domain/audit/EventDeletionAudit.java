package org.i19n.eventorch.modules.event.planning.domain.audit;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/** Retains the minimum evidence that an event was intentionally purged. */
@Entity
@Table(name = "event_deletion_audits")
@Getter
@Setter
@NoArgsConstructor
public class EventDeletionAudit extends BaseEntity {
    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;
    @Column(name = "event_id", nullable = false)
    private UUID eventId;
    @Column(name = "event_name", nullable = false, length = 255)
    private String eventName;
    @Column(name = "event_status", nullable = false, length = 30)
    private String eventStatus;
    @Column(name = "deleted_by")
    private UUID deletedBy;
    @Column(name = "deleted_at", nullable = false)
    private Instant deletedAt;
    @Column(nullable = false, length = 500)
    private String reason;
}
