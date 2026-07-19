package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.util.UUID;

/**
 * An immutable snapshot of the event budget (headline, contingency, and lines)
 * captured when a BUDGET approval is granted. The stored snapshot comes from
 * the approval's own snapshotJson, so a version is always exactly what the
 * client approved — never a live draft.
 */
@Entity
@Table(name = "budget_versions")
@Getter
@Setter
@NoArgsConstructor
public class BudgetVersion extends BaseEntity {

    @Column(name = "event_budget_id", nullable = false)
    private UUID eventBudgetId;

    @Column(name = "version_number", nullable = false)
    private int versionNumber;

    @Column(name = "snapshot_json", nullable = false, columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "approval_id")
    private UUID approvalId;

    @Column(name = "approved_at", nullable = false)
    private Instant approvedAt;
}
