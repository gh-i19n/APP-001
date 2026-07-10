package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "risk_items")
@Getter
@Setter
@NoArgsConstructor
public class RiskItem extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String risk;

    @Column(name = "risk_code", length = 120)
    private String riskCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority likelihood = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority impact = Priority.MEDIUM;

    @Column(columnDefinition = "TEXT")
    private String mitigation;

    @Column(name = "linked_service_ids_json", columnDefinition = "TEXT")
    private String linkedServiceIdsJson;

    @Column(nullable = false, length = 20)
    private String phase;
}
