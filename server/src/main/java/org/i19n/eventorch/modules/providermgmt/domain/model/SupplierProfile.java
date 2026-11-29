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
import org.i19n.eventorch.shared.BaseEntity;

import java.util.UUID;

/** Supplier-owned business details shared with planners in the Eventorch directory. */
@Entity
@Table(name = "supplier_profiles")
@Getter
@Setter
@NoArgsConstructor
public class SupplierProfile extends BaseEntity {
    @Column(name = "organization_id", nullable = false, unique = true)
    private UUID organizationId;

    @Column(name = "business_name", nullable = false, length = 255)
    private String businessName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private ProviderCategory category;

    @Column(nullable = false, length = 200)
    private String location;

    @Column(name = "contact_email", nullable = false, length = 320)
    private String contactEmail;

    @Column(name = "contact_phone", nullable = false, length = 30)
    private String contactPhone;

    @Column(length = 500)
    private String website;

    @Column(columnDefinition = "TEXT")
    private String description;
}
