package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.shared.domain.TenantAwareEntity;

import java.util.UUID;

@Entity
@Table(name = "dependencies")
@Getter
@Setter
@NoArgsConstructor
public class ServiceDependency extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "upstream_service_id", nullable = false)
    private UUID upstreamServiceId;

    @Column(name = "downstream_service_id", nullable = false)
    private UUID downstreamServiceId;

    @Enumerated(EnumType.STRING)
    @Column(name = "dependency_type", nullable = false, length = 2)
    private DependencyType dependencyType = DependencyType.FS;

    @Column(name = "is_blocking", nullable = false)
    private boolean blocking = true;

    @Column(nullable = false)
    private boolean critical = true;

    @Column(name = "lag_days", nullable = false)
    private int lagDays = 0;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
