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
@Table(name = "plan_objectives")
@Getter
@Setter
@NoArgsConstructor
public class PlanObjective extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;

    @Column(length = 100)
    private String metric;

    @Column(length = 200)
    private String target;

    @Column(name = "measurement_method", length = 200)
    private String measurementMethod;

    @Column(nullable = false)
    private int priority = 3;
}
