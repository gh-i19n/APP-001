package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "planner_assumptions")
@Getter
@Setter
@NoArgsConstructor
public class PlannerAssumption extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String assumption;

    @Column(columnDefinition = "TEXT")
    private String basis;

    @Column(name = "needs_review", nullable = false)
    private boolean needsReview;
}
