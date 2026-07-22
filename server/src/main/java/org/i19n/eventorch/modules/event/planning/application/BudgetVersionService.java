package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetSnapshotDocument;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetVersionPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetVersion;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ApprovalRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Budget versions + the BUDGET approval workflow. A budget is sent for
 * approval with a frozen snapshot; while the approval is pending, structural
 * budget mutations are blocked (see {@link BudgetService}) so what the client
 * reviews equals the live budget. On APPROVED (via
 * {@link BudgetLockOnApprovalListener}) the approval's own snapshot becomes
 * immutable version N and the budget locks. Reopen returns it to ACTIVE for
 * amendment; re-approval produces version N+1.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BudgetVersionService {

    private final BudgetPort budgetPort;
    private final BudgetVersionPort budgetVersionPort;
    private final ApprovalService approvalService;
    private final ApprovalRepository approvalRepository;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public record SendForApprovalCommand(
        UUID recipientContactId,
        String title,
        String description,
        LocalDate dueDate
    ) {}

    public record BudgetVersionView(
        UUID id,
        int versionNumber,
        UUID approvalId,
        Instant approvedAt,
        BudgetSnapshotDocument snapshot
    ) {}

    @Transactional(readOnly = true)
    public List<BudgetVersionView> listVersions(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        return budgetPort.findBudgetByEventId(event.getId())
            .map(budget -> budgetVersionPort.findByEventBudgetId(budget.getId()).stream()
                .map(this::view)
                .toList())
            .orElse(List.of());
    }

    @Transactional
    public Approval sendForApproval(String eventIdOrSlug, SendForApprovalCommand cmd) {
        Event event = requireEvent(eventIdOrSlug);
        EventBudget budget = budgetPort.findBudgetByEventId(event.getId())
            .orElseThrow(() -> new IllegalArgumentException("Create the event budget first."));
        if (budget.getStatus() == BudgetStatus.LOCKED) {
            throw new IllegalArgumentException(
                "Budget is already approved and locked; reopen it before requesting approval again.");
        }
        if (approvalService.hasPendingApproval(event.getId(), ApprovalSubjectType.BUDGET)) {
            throw new IllegalArgumentException(
                "A budget approval is already out for review; withdraw it to send a new one.");
        }
        String snapshotJson = serialize(BudgetSnapshotDocument.from(
            budget, budgetPort.findBudgetLines(budget.getId())));
        Approval approval = approvalService.create(event.getId(),
            new ApprovalService.CreateApprovalCommand(
                ApprovalSubjectType.BUDGET,
                budget.getId(),
                cmd.title() != null && !cmd.title().isBlank() ? cmd.title() : "Event budget",
                cmd.description(),
                tenantContext.getUserId(),
                cmd.recipientContactId(),
                cmd.dueDate()));
        Approval sent = approvalService.send(event.getId(), approval.getId(), snapshotJson);
        collaborationService.trackActivity(
            event.getOrganizationId(), event.getId(), "BUDGET_SENT_FOR_APPROVAL",
            EventCollaborationService.EVENT_BUDGET, budget.getId(),
            tenantContext.getUserId(), "Budget sent for client approval", null);
        return sent;
    }

    /**
     * Reacts to a granted BUDGET approval: freezes the approval's snapshot as
     * the next immutable version and locks the budget. Invoked by
     * {@link BudgetLockOnApprovalListener} after the decision transaction
     * commits — idempotent per approval so a redelivered event cannot mint a
     * duplicate version.
     */
    @Transactional
    public void captureApprovedVersion(UUID approvalId) {
        Approval approval = approvalRepository.findById(approvalId)
            .orElseThrow(() -> new IllegalArgumentException("Approval not found: " + approvalId));
        if (approval.getSubjectType() != ApprovalSubjectType.BUDGET
            || approval.getStatus() != ApprovalStatus.APPROVED) {
            return;
        }
        EventBudget budget = budgetPort.findBudgetByEventId(approval.getEventId())
            .orElse(null);
        if (budget == null || budget.getId() == null
            || !budget.getId().equals(approval.getSubjectId())) {
            log.warn("BUDGET approval {} no longer matches the event budget; skipping version capture",
                approvalId);
            return;
        }
        boolean alreadyCaptured = budgetVersionPort.findByEventBudgetId(budget.getId()).stream()
            .anyMatch(version -> approvalId.equals(version.getApprovalId()));
        if (alreadyCaptured) {
            return;
        }

        BudgetVersion version = new BudgetVersion();
        version.setEventBudgetId(budget.getId());
        version.setVersionNumber(budget.getLatestVersionNumber() + 1);
        version.setSnapshotJson(approval.getSnapshotJson());
        version.setApprovalId(approval.getId());
        version.setApprovedAt(approval.getDecidedAt() != null
            ? approval.getDecidedAt()
            : Instant.now());
        BudgetVersion saved = budgetVersionPort.save(version);

        budget.setLatestVersionNumber(saved.getVersionNumber());
        budget.setLatestApprovedVersionId(saved.getId());
        budget.setStatus(BudgetStatus.LOCKED);
        budgetPort.saveBudget(budget);

        eventPort.findEventById(approval.getEventId()).ifPresent(event ->
            collaborationService.trackActivity(
                event.getOrganizationId(), event.getId(), "BUDGET_APPROVED",
                EventCollaborationService.EVENT_BUDGET, budget.getId(),
                null, "Budget v" + saved.getVersionNumber() + " approved and locked", null));
    }

    @Transactional
    public BudgetService.BudgetWithLines reopen(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        EventBudget budget = budgetPort.findBudgetByEventId(event.getId())
            .orElseThrow(() -> new IllegalArgumentException("Create the event budget first."));
        if (budget.getStatus() != BudgetStatus.LOCKED) {
            throw new IllegalArgumentException("Only a locked budget can be reopened.");
        }
        budget.setStatus(BudgetStatus.ACTIVE);
        EventBudget saved = budgetPort.saveBudget(budget);
        collaborationService.trackActivity(
            event.getOrganizationId(), event.getId(), "BUDGET_REOPENED",
            EventCollaborationService.EVENT_BUDGET, saved.getId(),
            tenantContext.getUserId(), "Budget reopened for amendment", null);
        return new BudgetService.BudgetWithLines(
            saved, budgetPort.findBudgetLines(saved.getId()));
    }

    private BudgetVersionView view(BudgetVersion version) {
        return new BudgetVersionView(
            version.getId(), version.getVersionNumber(), version.getApprovalId(),
            version.getApprovedAt(), deserialize(version.getSnapshotJson()));
    }

    private String serialize(BudgetSnapshotDocument document) {
        return objectMapper.writeValueAsString(document);
    }

    private BudgetSnapshotDocument deserialize(String json) {
        try {
            return objectMapper.readValue(json, BudgetSnapshotDocument.class);
        } catch (Exception e) {
            log.warn("Unreadable budget version snapshot: {}", e.getMessage());
            return null;
        }
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }
}
