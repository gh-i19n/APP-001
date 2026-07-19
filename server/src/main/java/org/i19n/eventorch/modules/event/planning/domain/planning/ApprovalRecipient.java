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

@Entity
@Table(name = "approval_recipients")
@Getter
@Setter
@NoArgsConstructor
public class ApprovalRecipient extends BaseEntity {

    @Column(name = "approval_id", nullable = false)
    private UUID approvalId;

    @Column(name = "contact_id", nullable = false)
    private UUID contactId;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(nullable = false, length = 320)
    private String email;

    @Column(length = 20)
    private String decision;

    @Column(name = "decision_comment", columnDefinition = "TEXT")
    private String decisionComment;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "is_primary", nullable = false)
    private boolean primary;

    public boolean hasDecided() {
        return decision != null;
    }
}
