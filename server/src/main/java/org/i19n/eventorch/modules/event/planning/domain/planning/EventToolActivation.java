package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "event_tool_activations",
    uniqueConstraints = @UniqueConstraint(columnNames = {"event_id", "tool_id"})
)
@Getter
@Setter
@NoArgsConstructor
public class EventToolActivation extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "tool_id", nullable = false, length = 60)
    private String toolId;

    @Column(name = "activated_by", nullable = false)
    private UUID activatedBy;

    @Column(name = "activated_at", nullable = false)
    private Instant activatedAt = Instant.now();

    @Column(nullable = false)
    private boolean active = true;
}
