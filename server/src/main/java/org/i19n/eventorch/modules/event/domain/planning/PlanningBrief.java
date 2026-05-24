package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.shared.domain.TenantAwareEntity;

import java.util.UUID;

@Entity
@Table(name = "planning_briefs")
@Getter
@Setter
@NoArgsConstructor
public class PlanningBrief extends TenantAwareEntity {

    @Column(name = "event_id")
    private UUID eventId;

    @Column(name = "raw_text", columnDefinition = "TEXT")
    private String rawText;

    @Column(name = "document_url")
    private String documentUrl;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private EventPlanStatus status = EventPlanStatus.DRAFT;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
