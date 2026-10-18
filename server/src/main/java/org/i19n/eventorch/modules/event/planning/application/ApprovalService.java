package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.RealtimeSignal;
import org.springframework.context.ApplicationEventPublisher;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.event.ApprovalDecidedEvent;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.ApprovalRecipient;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventClientContact;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRecipientRepository;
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

    private final ApplicationTime applicationTime;

    private final ApprovalRepository approvalRepository;
    private final ApprovalRecipientRepository recipientRepository;
    private final EventClientContactRepository clientContactRepository;
    private final ExternalPortalAccessService externalPortalAccessService;
    private final ApplicationEventPublisher eventPublisher;
    private final ConceptApprovalSnapshotService conceptApprovalSnapshotService;
    private final EventRepository eventRepository;
    private final EventCollaborationService collaborationService;
    private final ApprovalRequestEmailService approvalRequestEmailService;
    private final CommercialGuardrailService commercialGuardrailService;
    private final ConceptInternalReviewService conceptInternalReviewService;
    private final StageReadinessService stageReadinessService;
    private final ConceptBaselineService conceptBaselineService;
    private final ConceptAmendmentService conceptAmendmentService;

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

    public record SendConceptApprovalCommand(
            UUID clientRequestKey,
            List<UUID> recipientContactIds,
            String description,
            LocalDate dueDate,
            UUID requestedBy) {
    }

    @Transactional(readOnly = true)
    public List<Approval> listByEvent(UUID eventId) {
        return approvalRepository.findByEventIdOrderByCreatedAtDesc(eventId);
    }

    @Transactional(readOnly = true)
    public Approval get(UUID eventId, UUID approvalId) {
        Approval approval = load(approvalId);
        requireEvent(approval, eventId);
        return approval;
    }

    @Transactional(readOnly = true)
    public boolean hasApprovedApproval(UUID eventId, ApprovalSubjectType subjectType) {
        return approvalRepository.existsByEventIdAndSubjectTypeAndStatus(eventId, subjectType, ApprovalStatus.APPROVED);
    }

    @Transactional(readOnly = true)
    public boolean hasPendingApproval(UUID eventId, ApprovalSubjectType subjectType) {
        return approvalRepository.findByEventIdAndSubjectTypeAndStatus(eventId, subjectType, ApprovalStatus.SENT)
                .stream()
                .anyMatch(approval -> !approval.isExpired(applicationTime.now()));
    }

    @Transactional(readOnly = true)
    public void requireApprovedConcept(UUID eventId) {
        Approval latest = approvalRepository.findByEventIdOrderByCreatedAtDesc(eventId).stream()
                .filter(approval -> approval.getSubjectType() == ApprovalSubjectType.EVENT_PLAN)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("There is no client-approved Concept to hand off."));
        if (latest.getStatus() != ApprovalStatus.APPROVED) {
            throw new IllegalStateException("The latest Concept approval is not approved.");
        }
        boolean locked = eventRepository.findById(eventId)
                .map(org.i19n.eventorch.modules.event.planning.domain.model.Event::isConceptLocked)
                .orElse(false);
        if (!locked) {
            throw new IllegalStateException("The approved Concept must be locked before Coordination can start.");
        }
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

    /** Creates recipients and sends one Concept request as a retry-safe operation. */
    @Transactional
    public Approval sendConceptApproval(UUID eventId, SendConceptApprovalCommand cmd) {
        if (cmd.clientRequestKey() == null) {
            throw new IllegalArgumentException("A request key is required.");
        }
        if (cmd.recipientContactIds() == null || cmd.recipientContactIds().isEmpty()) {
            throw new IllegalArgumentException("Choose at least one client approver.");
        }
        if (cmd.recipientContactIds().stream().distinct().count() != cmd.recipientContactIds().size()) {
            throw new IllegalArgumentException("A client approver can only be selected once.");
        }
        conceptBaselineService.lockConceptEvent(eventId);
        Approval existing = approvalRepository
                .findByEventIdAndClientRequestKey(eventId, cmd.clientRequestKey())
                .orElse(null);
        if (existing != null) {
            List<ApprovalRecipient> existingRecipients = recipientRepository
                    .findByApprovalIdOrderByCreatedAtAsc(existing.getId());
            java.util.Set<UUID> existingAdditionalRecipientIds = existingRecipients.stream()
                    .filter(recipient -> !recipient.isPrimary())
                    .map(ApprovalRecipient::getContactId)
                    .collect(java.util.stream.Collectors.toSet());
            java.util.Set<UUID> requestedAdditionalRecipientIds = new java.util.HashSet<>(
                    cmd.recipientContactIds().subList(1, cmd.recipientContactIds().size()));
            if (!java.util.Objects.equals(existing.getDescription(), cmd.description())
                    || !java.util.Objects.equals(existing.getDueDate(), cmd.dueDate())
                    || !java.util.Objects.equals(existing.getRecipientContactId(), cmd.recipientContactIds().getFirst())
                    || existingAdditionalRecipientIds.size() != cmd.recipientContactIds().size() - 1
                    || !existingAdditionalRecipientIds.equals(requestedAdditionalRecipientIds)) {
                throw new IllegalStateException("This request key was already used for a different client request.");
            }
            if (existing.getStatus() == ApprovalStatus.DRAFT) {
                return send(eventId, existing.getId(), null);
            }
            return existing;
        }
        conceptBaselineService.requireEditableEvent(eventId);

        UUID primaryContactId = cmd.recipientContactIds().getFirst();
        Approval approval = create(eventId, new CreateApprovalCommand(
                ApprovalSubjectType.EVENT_PLAN,
                null,
                "Approve the event concept",
                cmd.description(),
                cmd.requestedBy(),
                primaryContactId,
                cmd.dueDate()));
        approval.setClientRequestKey(cmd.clientRequestKey());
        approval = approvalRepository.save(approval);
        for (UUID contactId : cmd.recipientContactIds().subList(1, cmd.recipientContactIds().size())) {
            addRecipient(eventId, approval.getId(), contactId);
        }
        return send(eventId, approval.getId(), null);
    }

    @Transactional
    public Approval update(UUID eventId, UUID approvalId, UpdateApprovalCommand cmd) {
        Approval a = loadForUpdate(approvalId);
        requireEvent(a, eventId);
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
    public Approval send(UUID eventId, UUID approvalId, String snapshotJson) {
        Approval initial = load(approvalId);
        if (initial.getSubjectType() == ApprovalSubjectType.EVENT_PLAN) {
            conceptBaselineService.lockConceptEvent(eventId);
        }
        Approval a = loadForUpdate(approvalId);
        requireEvent(a, eventId);
        requireDraft(a);
        if (a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN) {
            conceptBaselineService.requireEditableEvent(eventId);
        }
        if (a.getRecipientContactId() == null) {
            throw new IllegalStateException("A saved client contact is required before sending");
        }
        // ADR-020: Concept approves the commercial boundary, not a detailed
        // supplier estimate that can only be developed during Coordination.
        if (a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
                && !commercialGuardrailService.isConfirmed(a.getEventId())) {
            throw new IllegalStateException(
                    "Confirm the commercial guardrail before submitting the concept for client approval.");
        }
        // A second team member must review the concept before it reaches the
        // client — closes the "no internal reviewer" gap against standard
        // planning practice.
        if (a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
                && !conceptInternalReviewService.isApproved(a.getEventId())) {
            throw new IllegalStateException(
                    "An internal reviewer must approve the concept before it can be sent to the client.");
        }
        if (a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN) {
            List<String> blockers = stageReadinessService.conceptSubmissionBlockers(a.getEventId());
            if (!blockers.isEmpty()) {
                throw new IllegalStateException(
                    "Complete the Concept before requesting client approval: " + String.join(", ", blockers));
            }
        }
        a.setToken(generateToken());
        a.setSnapshotJson(
                a.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
                        ? conceptApprovalSnapshotService.buildSnapshotJson(a.getEventId())
                        : snapshotJson);
        a.setStatus(ApprovalStatus.SENT);
        Instant sentAt = applicationTime.now();
        a.setSentAt(sentAt);
        a.setExpiresAt(sentAt.plus(30, ChronoUnit.DAYS));
        Approval saved = approvalRepository.save(a);

        seedPrimaryRecipientRow(saved);
        for (ApprovalRecipient recipient : recipientRepository.findByApprovalIdOrderByCreatedAtAsc(saved.getId())) {
            ExternalPortalAccess access = externalPortalAccessService.ensureClientPortalAccess(
                    saved.getEventId(), recipient.getContactId());
            approvalRequestEmailService.sendApprovalRequestEmail(saved, access, saved.getRequestedBy());
        }
        return saved;
    }

    /**
     * Additional recipients an approval is sent to, alongside the primary
     * contact set at creation — every recipient must approve for the whole
     * request to settle as APPROVED. Only while DRAFT, so recipients can't be
     * changed once the client-facing send has gone out.
     */
    @Transactional
    public ApprovalRecipient addRecipient(UUID eventId, UUID approvalId, UUID contactId) {
        Approval a = loadForUpdate(approvalId);
        requireEvent(a, eventId);
        requireDraft(a);
        if (recipientRepository.existsByApprovalIdAndContactId(approvalId, contactId)
                || contactId.equals(a.getRecipientContactId())) {
            throw new IllegalArgumentException("This contact is already a recipient of this approval.");
        }
        EventClientContact contact = clientContactRepository.findByIdAndEventId(contactId, a.getEventId())
                .orElseThrow(() -> new IllegalArgumentException("Client contact not found: " + contactId));
        ApprovalRecipient recipient = new ApprovalRecipient();
        recipient.setApprovalId(approvalId);
        recipient.setContactId(contact.getId());
        recipient.setName(contact.getName());
        recipient.setEmail(contact.getEmail());
        recipient.setPrimary(false);
        return recipientRepository.save(recipient);
    }

    @Transactional
    public void removeRecipient(UUID eventId, UUID approvalId, UUID recipientId) {
        Approval a = loadForUpdate(approvalId);
        requireEvent(a, eventId);
        requireDraft(a);
        ApprovalRecipient recipient = recipientRepository.findById(recipientId)
                .orElseThrow(() -> new IllegalArgumentException("Recipient not found: " + recipientId));
        if (!approvalId.equals(recipient.getApprovalId())) {
            throw new IllegalArgumentException("Recipient does not belong to this approval.");
        }
        if (recipient.isPrimary()) {
            throw new IllegalArgumentException("The primary recipient can't be removed — update it instead.");
        }
        recipientRepository.delete(recipient);
    }

    @Transactional(readOnly = true)
    public List<ApprovalRecipient> recipientsOf(UUID approvalId) {
        return recipientRepository.findByApprovalIdOrderByCreatedAtAsc(approvalId);
    }

    private void seedPrimaryRecipientRow(Approval a) {
        if (recipientRepository.existsByApprovalIdAndContactId(a.getId(), a.getRecipientContactId())) {
            return;
        }
        ApprovalRecipient primary = new ApprovalRecipient();
        primary.setApprovalId(a.getId());
        primary.setContactId(a.getRecipientContactId());
        primary.setName(a.getRecipientName());
        primary.setEmail(a.getRecipientEmail());
        primary.setPrimary(true);
        recipientRepository.save(primary);
    }

    @Transactional
    public Approval withdraw(UUID eventId, UUID approvalId) {
        Approval initial = load(approvalId);
        if (initial.getSubjectType() == ApprovalSubjectType.EVENT_PLAN) {
            conceptBaselineService.lockConceptEvent(eventId);
        }
        Approval a = loadForUpdate(approvalId);
        requireEvent(a, eventId);
        if (a.getStatus() == ApprovalStatus.APPROVED) {
            throw new IllegalStateException("Cannot withdraw an approved request");
        }
        a.setStatus(ApprovalStatus.WITHDRAWN);
        return approvalRepository.save(a);
    }

    @Transactional(readOnly = true)
    public List<Approval> listByRecipientContact(UUID recipientContactId) {
        return approvalRepository.findAllWhereContactIsRecipient(recipientContactId);
    }

    /**
     * Records one recipient's decision. A rejection or change request settles
     * the whole approval immediately (fail-fast — no point waiting on the
     * others); an approval only settles the whole request once every
     * recipient has approved, so a single named contact and a multi-party
     * sign-off go through the exact same path.
     */
    @Transactional
    public Approval recordDecisionForRecipient(
            UUID approvalId,
            UUID recipientContactId,
            String decision,
            String comment) {
        Approval approval = load(approvalId);
        if (approval.getSubjectType() == ApprovalSubjectType.EVENT_PLAN) {
            conceptBaselineService.lockConceptEvent(approval.getEventId());
            approval = loadForUpdate(approvalId);
        }
        ApprovalRecipient recipient = recipientRepository.findByApprovalIdAndContactId(approvalId, recipientContactId)
                .orElseThrow(() -> new IllegalArgumentException("Approval does not belong to this client portal"));
        if (recipient.hasDecided()) {
            throw new IllegalStateException("A decision has already been recorded for this recipient");
        }
        validateDecisionState(approval, decision, comment);
        if (approval.getSubjectType() == ApprovalSubjectType.EVENT_PLAN
                && "APPROVED".equals(decision)
                && (approval.getSnapshotJson() == null
                    || !conceptApprovalSnapshotService.fingerprint(approval.getSnapshotJson())
                            .equals(conceptApprovalSnapshotService.fingerprint(approval.getEventId())))) {
            throw new IllegalStateException(
                    "The Concept changed after this request was sent. Withdraw it and request approval for the current package.");
        }

        recipient.setDecision(decision);
        recipient.setDecisionComment(comment);
        recipient.setDecidedAt(applicationTime.now());
        recipientRepository.save(recipient);

        boolean settles = !"APPROVED".equals(decision)
                || recipientRepository.findByApprovalIdOrderByCreatedAtAsc(approvalId).stream()
                        .allMatch(r -> "APPROVED".equals(r.getDecision()));

        if (!settles) {
            eventPublisher.publishEvent(RealtimeSignal.review(approval.getEventId()));
            notifyPlannerOfPartialDecision(approval, recipient);
            return approval;
        }

        approval.setDecision(decision);
        approval.setDecisionComment(comment);
        approval.setDecidedAt(recipient.getDecidedAt());
        approval.setStatus(ApprovalStatus.valueOf(decision));
        Approval saved = approvalRepository.save(approval);
        if (ApprovalSubjectType.EVENT_PLAN == saved.getSubjectType()
                && "APPROVED".equals(decision)) {
            conceptAmendmentService.lockOnApproval(saved.getEventId());
        }
        eventPublisher.publishEvent(RealtimeSignal.review(saved.getEventId()));
        // Domain event so subject-specific reactions (e.g. budget locking on a
        // granted BUDGET approval) run after this transaction commits without
        // ApprovalService knowing about them.
        eventPublisher.publishEvent(new ApprovalDecidedEvent(
                saved.getEventId(), saved.getId(), saved.getSubjectType(), decision));
        notifyPlannerOfDecision(saved, comment);
        return saved;
    }

    private void notifyPlannerOfPartialDecision(Approval approval, ApprovalRecipient recipient) {
        eventRepository.findById(approval.getEventId()).ifPresent(event -> {
            UUID plannerId = event.getLeadPlannerId() != null
                    ? event.getLeadPlannerId()
                    : event.getCreatedBy();
            collaborationService.notifyUser(
                    event, plannerId, null, "APPROVAL_PARTIAL_DECISION",
                    "Partial approval recorded",
                    recipient.getName() + " approved \"" + approval.getTitle()
                            + "\" — waiting on the other recipients.",
                    "APPROVAL", approval.getId());
        });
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
        if (approval.isExpired(applicationTime.now())) {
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

    private Approval loadForUpdate(UUID approvalId) {
        return approvalRepository.findByIdForUpdate(approvalId)
                .orElseThrow(() -> new IllegalArgumentException("Approval not found: " + approvalId));
    }

    private void requireDraft(Approval a) {
        if (a.getStatus() != ApprovalStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT approvals can be modified; current: " + a.getStatus());
        }
    }

    private void requireEvent(Approval approval, UUID eventId) {
        if (!approval.getEventId().equals(eventId)) {
            throw new IllegalArgumentException("Approval does not belong to this event.");
        }
    }

    private String generateToken() {
        return UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }
}
