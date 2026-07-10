package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "service_tasks", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class ServiceTask extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "service_requirement_id", nullable = false)
    private UUID serviceRequirementId;

    @Column(nullable = false, length = 500)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(nullable = false, length = 10)
    private String priority = "MEDIUM";

    @Column(name = "assigned_to")
    private UUID assignedTo;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "blocked_reason", columnDefinition = "TEXT")
    private String blockedReason;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
