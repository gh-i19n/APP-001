package org.i19n.eventorch.modules.providermgmt.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

@Entity
@Table(name = "provider_offerings", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class ProviderOffering extends BaseEntity {

    @Column(name = "provider_id", nullable = false)
    private UUID providerId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, length = 50)
    private String category;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "event_types", columnDefinition = "TEXT")
    private String eventTypes;

    @Column(columnDefinition = "TEXT")
    private String locations;

    @Column(name = "pricing_model", nullable = false, length = 30)
    private String pricingModel = "QUOTED";

    private Integer capacity;

    @Column(name = "lead_time_days")
    private Integer leadTimeDays;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;
}
