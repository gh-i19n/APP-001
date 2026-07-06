package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "deliverables", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class Deliverable extends BaseEntity {

    @Column(name = "service_requirement_id", nullable = false)
    private UUID serviceRequirementId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 20)
    private String status = "NOT_STARTED";

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "assigned_to", length = 255)
    private String assignedTo;

    @Column(name = "acceptance_criteria", columnDefinition = "TEXT")
    private String acceptanceCriteria;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
