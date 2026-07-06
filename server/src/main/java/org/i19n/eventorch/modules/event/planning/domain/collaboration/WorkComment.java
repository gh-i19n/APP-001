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
@Table(name = "comments", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class WorkComment extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "conversation_id", nullable = false)
    private UUID conversationId;

    @Column(name = "author_id", nullable = false)
    private UUID authorId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;
}
