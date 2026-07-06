package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.util.UUID;

@Entity
@Table(name = "conversations", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class Conversation extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "context_type", nullable = false, length = 40)
    private String contextType;

    @Column(name = "context_id", nullable = false)
    private UUID contextId;
}
