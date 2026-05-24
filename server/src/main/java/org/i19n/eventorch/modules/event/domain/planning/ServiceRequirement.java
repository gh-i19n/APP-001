package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "service_requirements")
@Getter
@Setter
@NoArgsConstructor
public class ServiceRequirement extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "service_name", nullable = false, length = 255)
    private String serviceName;

    @Column(nullable = false, length = 50)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceRequirementStatus status = ServiceRequirementStatus.REQUIRED;

    @Enumerated(EnumType.STRING)
    @Column(name = "required_phase", nullable = false, length = 20)
    private PhaseScope requiredPhase = PhaseScope.PLANNING;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "dependencies_json", columnDefinition = "TEXT")
    private String dependenciesJson;

    @Column(name = "risk_if_missing", columnDefinition = "TEXT")
    private String riskIfMissing;

    @Column(name = "suggested_owner_role", length = 100)
    private String suggestedOwnerRole;

    @Column(name = "is_subtype_specific", nullable = false)
    private boolean subtypeSpecific;
}
