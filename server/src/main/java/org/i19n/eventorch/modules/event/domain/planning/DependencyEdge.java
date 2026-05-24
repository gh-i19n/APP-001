package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "dependency_edges")
@Getter
@Setter
@NoArgsConstructor
public class DependencyEdge extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "from_node", nullable = false, length = 255)
    private String fromNode;

    @Column(name = "to_node", nullable = false, length = 255)
    private String toNode;

    @Enumerated(EnumType.STRING)
    @Column(name = "dependency_type", nullable = false, length = 2)
    private DependencyType dependencyType = DependencyType.FS;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority criticality = Priority.MEDIUM;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(nullable = false, length = 20)
    private String phase;
}
