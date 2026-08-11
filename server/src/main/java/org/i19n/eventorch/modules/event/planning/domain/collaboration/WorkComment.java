package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.util.UUID;
import java.time.Instant;

/** Stores one durable human-authored update inside a collaboration conversation. */
@Entity
@Table(name = "comments")
@Getter
@Setter
@NoArgsConstructor
public class WorkComment extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    /** Package boundary copied from the conversation for safe, efficient feeds. */
    @Column(name = "delivery_package_id")
    private UUID deliveryPackageId;

    @Column(name = "conversation_id", nullable = false)
    private UUID conversationId;

    @Column(name = "author_id", nullable = false)
    private UUID authorId;

    /** Optional parent keeps replies understandable without creating chat rooms. */
    @Column(name = "reply_to_comment_id")
    private UUID replyToCommentId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    /** Rejects a stale edit when another tab changed the same comment first. */
    @Version
    private long version;
}
