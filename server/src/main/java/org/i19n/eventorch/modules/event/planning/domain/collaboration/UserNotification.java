package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_notifications", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class UserNotification extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "recipient_id", nullable = false)
    private UUID recipientId;

    @Column(name = "notification_type", nullable = false, length = 60)
    private String notificationType;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "entity_type", nullable = false, length = 40)
    private String entityType;

    @Column(name = "entity_id", nullable = false)
    private UUID entityId;

    @Column(name = "read_at")
    private Instant readAt;
}
