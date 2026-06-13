package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ApprovalService {

    private final ApprovalRepository approvalRepository;

    public record CreateApprovalCommand(
        ApprovalSubjectType subjectType,
        UUID subjectId,
        String title,
        String description,
        UUID requestedBy,
        String recipientName,
        String recipientEmail,
        LocalDate dueDate
    ) {}

    public record UpdateApprovalCommand(
        String title,
        String description,
        String recipientName,
        String recipientEmail,
        LocalDate dueDate
    ) {}

    @Transactional(readOnly = true)
    public List<Approval> listByEvent(UUID eventId) {
        return approvalRepository.findByEventIdOrderByCreatedAtDesc(eventId);
    }

    @Transactional(readOnly = true)
    public Approval getByToken(String token) {
        return approvalRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Approval not found"));
    }

    @Transactional
    public Approval create(UUID eventId, CreateApprovalCommand cmd) {
        Approval a = new Approval();
        a.setEventId(eventId);
        a.setSubjectType(cmd.subjectType());
        a.setSubjectId(cmd.subjectId());
        a.setTitle(cmd.title());
        a.setDescription(cmd.description());
        a.setRequestedBy(cmd.requestedBy());
        a.setRecipientName(cmd.recipientName());
        a.setRecipientEmail(cmd.recipientEmail());
        a.setDueDate(cmd.dueDate());
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval update(UUID approvalId, UpdateApprovalCommand cmd) {
        Approval a = load(approvalId);
        requireDraft(a);
        if (cmd.title() != null && !cmd.title().isBlank()) a.setTitle(cmd.title());
        if (cmd.description() != null) a.setDescription(cmd.description());
        if (cmd.recipientName() != null) a.setRecipientName(cmd.recipientName());
        if (cmd.recipientEmail() != null) a.setRecipientEmail(cmd.recipientEmail());
        if (cmd.dueDate() != null) a.setDueDate(cmd.dueDate());
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval send(UUID approvalId, String snapshotJson) {
        Approval a = load(approvalId);
        requireDraft(a);
        if (a.getRecipientEmail() == null || a.getRecipientEmail().isBlank()) {
            throw new IllegalStateException("A recipient email is required before sending");
        }
        a.setToken(generateToken());
        a.setSnapshotJson(snapshotJson);
        a.setStatus(ApprovalStatus.SENT);
        a.setSentAt(Instant.now());
        a.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval withdraw(UUID approvalId) {
        Approval a = load(approvalId);
        if (a.getStatus() == ApprovalStatus.APPROVED) {
            throw new IllegalStateException("Cannot withdraw an approved request");
        }
        a.setStatus(ApprovalStatus.WITHDRAWN);
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval recordDecision(String token, String decision, String comment) {
        Approval a = approvalRepository.findByToken(token)
            .orElseThrow(() -> new IllegalArgumentException("Approval not found"));
        if (a.isExpired()) {
            throw new IllegalStateException("This approval link has expired");
        }
        if (!a.isPending()) {
            throw new IllegalStateException("A decision has already been recorded for this approval");
        }
        if (!"APPROVED".equals(decision)
            && !"CHANGES_REQUESTED".equals(decision)
            && !"REJECTED".equals(decision)) {
            throw new IllegalArgumentException("Decision must be APPROVED, CHANGES_REQUESTED, or REJECTED");
        }
        if ("CHANGES_REQUESTED".equals(decision) && (comment == null || comment.isBlank())) {
            throw new IllegalArgumentException("A comment is required when requesting changes");
        }
        a.setDecision(decision);
        a.setDecisionComment(comment);
        a.setDecidedAt(Instant.now());
        a.setStatus(ApprovalStatus.valueOf(decision));
        return approvalRepository.save(a);
    }

    private Approval load(UUID approvalId) {
        return approvalRepository.findById(approvalId)
            .orElseThrow(() -> new IllegalArgumentException("Approval not found: " + approvalId));
    }

    private void requireDraft(Approval a) {
        if (a.getStatus() != ApprovalStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT approvals can be modified; current: " + a.getStatus());
        }
    }

    private String generateToken() {
        return UUID.randomUUID().toString().replace("-", "")
            + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }
}
