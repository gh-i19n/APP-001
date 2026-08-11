package org.i19n.eventorch.modules.event.planning.domain.collaboration;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Represents a coordination task that can begin unassigned and later project
 * into My Work once a named user owns it.
 */
@Entity
@Table(name = "tasks")
@Getter
@Setter
@NoArgsConstructor
public class Task extends TenantAwareEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "conversation_id")
    private UUID conversationId;

    @Column(name = "context_type", nullable = false, length = 40)
    private String contextType;

    @Column(name = "context_id", nullable = false)
    private UUID contextId;

    @Column(name = "parent_context_type", length = 40)
    private String parentContextType;

    @Column(name = "parent_context_id")
    private UUID parentContextId;

    /**
     * Names the parent when it is a fixed heading rather than a row — currently
     * a task's owning {@code EventCapability}.
     *
     * A capability is an enum constant, so it has no UUID for
     * {@link #parentContextId} to point at. Storing the name keeps the link
     * readable without inventing synthetic ids for seven constants.
     */
    @Column(name = "parent_context_key", length = 60)
    private String parentContextKey;

    @Column(name = "item_type", nullable = false, length = 40)
    private String itemType;

    /**
     * Records why a generated responsibility exists, for example an explicit
     * Concept requirement or an inferred catalog recommendation.
     */
    @Column(name = "source_type", length = 30)
    private String sourceType;

    /** Suggested role before the responsibility has a named assignee. */
    @Column(name = "suggested_owner_role", length = 100)
    private String suggestedOwnerRole;

    @Column(length = 20)
    private String stage;

    @Column(nullable = false, length = 500)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(nullable = false, length = 20)
    private String priority;

    @Column(name = "assigned_to")
    private UUID assignedTo;

    /**
     * The package membership that authorises a package-task assignment.
     * {@code assignedTo} is the linked user's My Work delivery address.
     */
    @Column(name = "assigned_package_member_id")
    private UUID assignedPackageMemberId;

    @Column(name = "reported_by")
    private UUID reportedBy;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** Plain-language explanation required while this responsibility is blocked. */
    @Column(name = "blocked_reason", columnDefinition = "TEXT")
    private String blockedReason;
}
