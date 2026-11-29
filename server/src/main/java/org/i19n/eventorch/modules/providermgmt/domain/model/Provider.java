package org.i19n.eventorch.modules.providermgmt.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.i19n.eventorch.shared.TenantAwareEntity;
import java.util.UUID;

@Entity
@Table(name = "providers")
@Getter
@Setter
@NoArgsConstructor
public class Provider extends TenantAwareEntity {

    @Column(nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private ProviderCategory category = ProviderCategory.OTHER;

    @Column(name = "event_types", columnDefinition = "TEXT")
    private String eventTypes;

    @Column(nullable = false, length = 200)
    private String location;

    @Column(name = "contact_email", length = 320)
    private String contactEmail;

    @Column(name = "contact_phone", length = 30)
    private String contactPhone;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 500)
    private String website;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @Column
    private Integer rating;

    /** Set only when this planner record was saved from a registered supplier profile. */
    @Column(name = "supplier_organization_id")
    private UUID supplierOrganizationId;
}
