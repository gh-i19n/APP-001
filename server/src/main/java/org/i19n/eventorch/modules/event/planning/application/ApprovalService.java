package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.context.ApplicationEventPublisher;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventClientContactRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.i19n.eventorch.modules.invitation.domain.model.ExternalPortalAccess;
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
    private final EventClientContactRepository clientContactRepository;
    private final ExternalPortalAccessService externalPortalAccessService;
    private final ApplicationEventPublisher eventPublisher;
    private final ConceptApprovalSnapshotService conceptApprovalSnapshotService;
    private final EventRepository eventRepository;
    private final EventCollaborationService collaborationService;
    private final ApprovalRequestEmailService approvalRequestEmailService;
    private final BudgetEstimateService budgetEstimateService;

    public record CreateApprovalCommand(
            ApprovalSubjectType subjectType,
            UUID subjectId,
            String title,
            String description,
            UUID requestedBy,
            UUID recipientContactId,
            LocalDate dueDate) {
    }

    public record UpdateApprovalCommand(
            String title,
            String description,
            UUID recipientContactId,
            LocalDate dueDate) {
    }

    @Transactional(readOnly = true)
    public List<Approval> listByEvent(UUID eventId) {
        return approvalRepository.findByEventIdOrderByCreatedAtDesc(eventId);
    }

    @Transactional(readOnly = true)
    public boolean hasApprovedApproval(UUID eventId, ApprovalSubjectType subjectType) {
        return approvalRepository.existsByEventIdAndSubjectTypeAndStatus(eventId, subjectType, ApprovalStatus.APPROVED);
    }

    @Transactional(readOnly = true)
    public boolean hasPendingApproval(UUID eventId, ApprovalSubjectType subjectType) {
        return approvalRepository.existsByEventIdAndSubjectTypeAndStatus(eventId, subjectType, ApprovalStatus.SENT);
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
        applyRecipient(a, eventId, cmd.recipientContactId());
        a.setDueDate(cmd.dueDate());
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval update(UUID approvalId, UpdateApprovalCommand cmd) {
        Approval a = load(approvalId);
        requireDraft(a);
        if (cmd.title() != null && !cmd.title().isBlank())
            a.setTitle(cmd.title());
        if (cmd.description() != null)
            a.setDescription(cmd.description());
        if (cmd.recipientContactId() != null) {
            applyRecipient(a, a.getEventId(), cmd.recipientContactId());
        }
        if (cmd.dueDate() != null)
            a.setDueDate(cmd.dueDate());
        return approvalRepository.save(a);
    }

    @Transactional
    public Approval send(UUID approvalId, String snapshotJson) {
        Approval a = load(approvalId);
        requireDraft(a);
        if (a.getRecipientContactId() == null) {
            throw new IllegalStateException("A saved client contact is required before sending");
        }
        // The concept package sent to the client must include an analysed budget
        // estimate, so a concept cannot be submitted for approval until the
        // planner has accepted the budget estimate. ("Approve" is reserved for
        // the client's decision on the concept; the planner "accepts" the estimate.)
        if (a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
            && !budgetEstimateService.hasApprovedEstimate(a.getEventId())) {
            throw new IllegalStateException(
                "Accept the budget estimate before submitting the concept for client approval.");
        }
        a.setToken(generateToken());
        a.setSnapshotJson(
                a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
                        ? conceptApprovalSnapshotService.buildSnapshotJson(a.getEventId())
                        : snapshotJson);
        a.setStatus(ApprovalStatus.SENT);
        a.setSentAt(Instant.now());
        a.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        Approval saved = approvalRepository.save(a);
        ExternalPortalAccess access = externalPortalAccessService.ensureClientPortalAccess(
                saved.getEventId(),
                saved.getRecipientContactId());
        approvalRequestEmailService.sendApprovalRequestEmail(saved, access, saved.getRequestedBy());
        return saved;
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

    @Transactional(readOnly = true)
    public List<Approval> listByRecipientContact(UUID recipientContactId) {
        return approvalRepository.findByRecipientContactIdOrderByCreatedAtDesc(recipientContactId);
    }

    @Transactional
    public Approval recordDecisionForRecipient(
            UUID approvalId,
            UUID recipientContactId,
            String decision,
            String comment) {
        Approval approval = load(approvalId);
        if (!recipientContactId.equals(approval.getRecipientContactId())) {
            throw new IllegalArgumentException("Approval does not belong to this client portal");
        }
        validateDecisionState(approval, decision, comment);
        approval.setDecision(decision);
        approval.setDecisionComment(comment);
        approval.setDecidedAt(Instant.now());
        approval.setStatus(ApprovalStatus.valueOf(decision));
        Approval saved = approvalRepository.save(approval);
        eventPublisher.publishEvent(RealtimeSignal.review(saved.getEventId()));
        // Domain event so subject-specific reactions (e.g. budget locking on a
        // granted BUDGET approval) run after this transaction commits without
        // ApprovalService knowing about them.
        eventPublisher.publishEvent(new ApprovalDecidedEvent(
                saved.getEventId(), saved.getId(), saved.getSubjectType(), decision));
        notifyPlannerOfDecision(saved, comment);
        return saved;
    }

    private void notifyPlannerOfDecision(Approval saved, String comment) {
        eventRepository.findById(saved.getEventId()).ifPresent(event -> {
            UUID plannerId = event.getLeadPlannerId() != null
                    ? event.getLeadPlannerId()
                    : event.getCreatedBy();
            collaborationService.notifyUser(
                    event,
                    plannerId,
                    null,
                    "APPROVAL_DECIDED",
                    decisionTitle(saved.getDecision()),
                    saved.getTitle() + (comment != null && !comment.isBlank() ? " — " + comment : ""),
                    "APPROVAL",
                    saved.getId());
        });
    }

    private String decisionTitle(String decision) {
        return switch (decision) {
            case "APPROVED" -> "Approval granted";
            case "CHANGES_REQUESTED" -> "Changes requested";
            default -> "Approval rejected";
        };
    }

    private void applyRecipient(Approval approval, UUID eventId, UUID recipientContactId) {
        EventClientContact contact = clientContactRepository.findByIdAndEventId(recipientContactId, eventId)
                .orElseThrow(() -> new IllegalArgumentException("Client contact not found: " + recipientContactId));
        approval.setRecipientContactId(contact.getId());
        approval.setRecipientName(contact.getName());
        approval.setRecipientEmail(contact.getEmail());
    }

    private void validateDecisionState(Approval approval, String decision, String comment) {
        if (approval.isExpired()) {
            throw new IllegalStateException("This approval link has expired");
        }
        if (!approval.isPending()) {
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
