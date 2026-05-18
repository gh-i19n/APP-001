package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "blueprint_review_items")
@Getter
@Setter
@NoArgsConstructor
public class BlueprintReviewItem extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(nullable = false, length = 255)
    private String label;

    @Column(nullable = false)
    private boolean passed;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String detail;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(name = "checked_at")
    private Instant checkedAt;
}
