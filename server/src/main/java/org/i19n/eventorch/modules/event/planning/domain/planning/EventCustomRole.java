package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventAuthorizationAction;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRoleScope;
import org.i19n.eventorch.shared.BaseEntity;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "event_custom_roles")
@Getter
@Setter
@NoArgsConstructor
public class EventCustomRole extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EventRoleScope scope;

    @Column(nullable = false)
    private boolean active = true;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "event_custom_role_grants", joinColumns = @JoinColumn(name = "role_id"))
    @Column(name = "action", nullable = false, length = 60)
    @Enumerated(EnumType.STRING)
    private Set<EventAuthorizationAction> permissions = new HashSet<>();
}
