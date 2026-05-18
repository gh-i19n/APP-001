package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.DeliverableStatus;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "service_deliverables")
@Getter
@Setter
@NoArgsConstructor
public class ServiceDeliverable extends BaseEntity {

    @Column(name = "service_id", nullable = false)
    private UUID serviceId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DeliverableStatus status = DeliverableStatus.NOT_STARTED;

    @Column(name = "due_date")
    private LocalDate dueDate;
}
