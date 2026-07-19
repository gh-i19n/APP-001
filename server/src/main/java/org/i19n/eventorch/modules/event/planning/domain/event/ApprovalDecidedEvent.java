package org.i19n.eventorch.modules.event.planning.domain.event;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;

import java.util.UUID;

/**
 * Published when a client records a decision on an approval. Lets subsystems
 * react to decisions without coupling to {@code ApprovalService} — e.g. the
 * budget locks itself and captures a version when a BUDGET approval is granted.
 */
public record ApprovalDecidedEvent(
    UUID eventId,
    UUID approvalId,
    ApprovalSubjectType subjectType,
    String decision
) {
}
