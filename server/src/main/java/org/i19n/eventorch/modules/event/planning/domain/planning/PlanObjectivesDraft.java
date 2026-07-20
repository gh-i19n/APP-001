package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "plan_objectives_drafts")
@Getter
@Setter
@NoArgsConstructor
public class PlanObjectivesDraft extends BaseEntity {

    @Column(name = "plan_id", nullable = false, unique = true)
    private UUID planId;

    @Column(name = "items_json", nullable = false, columnDefinition = "TEXT")
    private String itemsJson;

    @Column(name = "generated_at", nullable = false)
    private Instant generatedAt;

    @Column(name = "applied_by")
    private UUID appliedBy;

    @Column(name = "applied_at")
    private Instant appliedAt;

    @Column(name = "dismissed_at")
    private Instant dismissedAt;
}
