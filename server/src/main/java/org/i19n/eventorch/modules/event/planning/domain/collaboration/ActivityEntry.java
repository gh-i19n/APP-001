package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.util.UUID;

/** Stores one factual lifecycle event for event-wide and package history views. */
@Entity
@Table(name = "activity_entries")
@Getter
@Setter
@NoArgsConstructor
public class ActivityEntry extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    /** Durable package identity so child changes remain in the correct history. */
    @Column(name = "delivery_package_id")
    private UUID deliveryPackageId;

    @Column(name = "activity_type", nullable = false, length = 60)
    private String activityType;

    @Column(name = "entity_type", nullable = false, length = 40)
    private String entityType;

    @Column(name = "entity_id", nullable = false)
    private UUID entityId;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(nullable = false, length = 500)
    private String summary;

    @Column(name = "details_json", columnDefinition = "TEXT")
    private String detailsJson;
}
