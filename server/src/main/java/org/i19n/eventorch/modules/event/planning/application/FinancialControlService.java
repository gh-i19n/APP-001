package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.BudgetPort;
import org.i19n.eventorch.modules.event.planning.application.port.CorporateEventPlanPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.FinancialRecordPort;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.domain.planning.FinancialRecord;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FinancialControlService {

    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final BudgetPort budgetPort;
    private final FinancialRecordPort financialRecordPort;
    private final ServiceRequirementPort serviceRequirementPort;
    private final CorporateEventPlanPort planPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final TenantContext tenantContext;

    public record CreateRecordCommand(
        UUID budgetLineId,
        UUID serviceRequirementId,
        UUID parentRecordId,
        FinancialRecordType recordType,
        FinancialRecordStatus status,
        BigDecimal amount,
        String reference,
        String description,
        LocalDate effectiveDate,
        LocalDate dueDate
    ) {}

    public record UpdateStatusCommand(FinancialRecordStatus status) {}

    public record FinancialRecordView(
        UUID id,
        UUID budgetLineId,
        UUID serviceRequirementId,
        UUID proposalId,
        UUID parentRecordId,
        FinancialRecordType recordType,
        FinancialRecordStatus status,
        BigDecimal amount,
        String reference,
        String description,
        LocalDate effectiveDate,
        LocalDate dueDate,
        UUID createdBy,
        UUID approvedBy,
        Instant approvedAt,
        Instant createdAt,
        Instant updatedAt
    ) {}

    public record FinancialSnapshot(
        UUID eventBudgetId,
        String currency,
        BigDecimal allocatedTotal,
        BigDecimal estimatedTotal,
        BigDecimal quotedTotal,
        BigDecimal committedTotal,
        BigDecimal invoicedTotal,
        BigDecimal paidTotal,
        BigDecimal outstandingTotal,
        BigDecimal variance,
        List<FinancialRecordView> records
    ) {}

    @Transactional(readOnly = true)
    public FinancialSnapshot getSnapshot(String eventIdOrSlug) {
        Event event = requireEvent(eventIdOrSlug);
        EventBudget budget = budgetPort.findBudgetByEventId(event.getId())
            .orElseGet(() -> draftBudget(event.getId()));
        List<BudgetLine> lines = budget.getId() == null
            ? List.of()
            : budgetPort.findBudgetLines(budget.getId());
        List<FinancialRecord> records = budget.getId() == null
            ? List.of()
            : financialRecordPort.findFinancialRecords(budget.getId());
        return snapshot(budget, lines, records);
    }

    @Transactional
    public FinancialSnapshot createRecord(String eventIdOrSlug, CreateRecordCommand command) {
        Event event = requireEvent(eventIdOrSlug);
        EventBudget budget = requireBudget(event.getId());
        BudgetLine line = requireLine(budget, command.budgetLineId());
        validateCommand(command, budget, line);

        FinancialRecord record = new FinancialRecord();
        record.setEventBudgetId(budget.getId());
        record.setBudgetLineId(line.getId());
        record.setServiceRequirementId(command.serviceRequirementId());
        record.setParentRecordId(command.parentRecordId());
        record.setRecordType(command.recordType());
        record.setStatus(defaultStatus(command.recordType(), command.status()));
        record.setAmount(command.amount());
        record.setReference(trimToNull(command.reference()));
        record.setDescription(trimToNull(command.description()));
        record.setEffectiveDate(command.effectiveDate());
        record.setDueDate(command.dueDate());
        record.setCreatedBy(tenantContext.getUserId());
        applyApprovalMetadata(record);
        FinancialRecord saved = financialRecordPort.saveFinancialRecord(record);
        synchronizeInvoiceStatus(budget, saved);

        if (saved.getRecordType() == FinancialRecordType.BUDGET_CHANGE
            && saved.getStatus() == FinancialRecordStatus.APPROVED) {
            applyBudgetChange(budget, saved);
        }

        collaborationService.trackActivity(
            event.getOrganizationId(), event.getId(), "FINANCIAL_RECORD_CREATED",
            EventCollaborationService.FINANCIAL_RECORD, saved.getId(),
            tenantContext.getUserId(),
            saved.getRecordType() + " recorded for " + line.getLabel(), null);
        return currentSnapshot(budget);
    }

    @Transactional
    public FinancialSnapshot updateStatus(
        String eventIdOrSlug,
        UUID recordId,
        UpdateStatusCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        EventBudget budget = requireBudget(event.getId());
        FinancialRecord record = financialRecordPort.findFinancialRecordById(recordId)
            .filter(item -> item.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Financial record not found."));
        FinancialRecordStatus previousStatus = record.getStatus();
        record.setStatus(command.status());
        applyApprovalMetadata(record);
        financialRecordPort.saveFinancialRecord(record);
        if (record.getRecordType() == FinancialRecordType.BUDGET_CHANGE
            && previousStatus != FinancialRecordStatus.APPROVED
            && record.getStatus() == FinancialRecordStatus.APPROVED) {
            applyBudgetChange(budget, record);
        }
        collaborationService.trackActivity(
            event.getOrganizationId(), event.getId(), "FINANCIAL_RECORD_STATUS_CHANGED",
            EventCollaborationService.FINANCIAL_RECORD, record.getId(),
            tenantContext.getUserId(),
            record.getRecordType() + " marked " + record.getStatus(), null);
        return currentSnapshot(budget);
    }

    @Transactional
    public void recordAcceptedProposal(
        Event event,
        ServiceRequirement service,
        Proposal proposal,
        UUID actorId
    ) {
        if (proposal.getProposedAmount() == null) {
            return;
        }
        if (financialRecordPort.findByProposalIdAndType(
            proposal.getId(), FinancialRecordType.COMMITMENT).isPresent()) {
            return;
        }
        EventBudget budget = budgetPort.findBudgetByEventId(event.getId())
            .orElseGet(() -> {
                EventBudget created = draftBudget(event.getId());
                created.setCurrency(proposal.getCurrency());
                return budgetPort.saveBudget(created);
            });
        if (!budget.getCurrency().equalsIgnoreCase(proposal.getCurrency())) {
            throw new IllegalArgumentException(
                "Accepted quote currency must match the event budget currency.");
        }
        BudgetLine line = resolveOrCreateLine(budget, service, proposal);

        FinancialRecord commitment = new FinancialRecord();
        commitment.setEventBudgetId(budget.getId());
        commitment.setBudgetLineId(line.getId());
        commitment.setServiceRequirementId(service.getId());
        commitment.setProposalId(proposal.getId());
        commitment.setRecordType(FinancialRecordType.COMMITMENT);
        commitment.setStatus(FinancialRecordStatus.APPROVED);
        commitment.setAmount(proposal.getProposedAmount());
        commitment.setReference("QUOTE-" + proposal.getId());
        commitment.setDescription(proposal.getTitle());
        commitment.setEffectiveDate(LocalDate.now());
        commitment.setCreatedBy(actorId);
        commitment.setApprovedBy(actorId);
        commitment.setApprovedAt(Instant.now());
        FinancialRecord saved = financialRecordPort.saveFinancialRecord(commitment);
        collaborationService.trackActivity(
            event.getOrganizationId(), event.getId(), "BUDGET_COMMITMENT_CREATED",
            EventCollaborationService.FINANCIAL_RECORD, saved.getId(), actorId,
            "Commitment created from accepted quote for " + service.getServiceName(), null);
    }

    private FinancialSnapshot currentSnapshot(EventBudget budget) {
        return snapshot(
            budget,
            budgetPort.findBudgetLines(budget.getId()),
            financialRecordPort.findFinancialRecords(budget.getId())
        );
    }

    private FinancialSnapshot snapshot(
        EventBudget budget,
        List<BudgetLine> lines,
        List<FinancialRecord> records
    ) {
        BigDecimal allocated = sumLines(lines);
        BigDecimal estimated = sum(records, FinancialRecordType.ESTIMATE);
        BigDecimal quoted = sum(records, FinancialRecordType.QUOTE);
        BigDecimal committed = sum(records, FinancialRecordType.COMMITMENT);
        BigDecimal invoiced = sum(records, FinancialRecordType.INVOICE);
        BigDecimal paid = sum(records, FinancialRecordType.PAYMENT);
        return new FinancialSnapshot(
            budget.getId(), budget.getCurrency(), allocated, estimated, quoted,
            committed, invoiced, paid, invoiced.subtract(paid),
            committed.subtract(allocated), records.stream().map(this::view).toList()
        );
    }

    private BigDecimal sumLines(List<BudgetLine> lines) {
        return lines.stream().map(BudgetLine::getAllocatedAmount).reduce(ZERO, BigDecimal::add);
    }

    private BigDecimal sum(List<FinancialRecord> records, FinancialRecordType type) {
        return records.stream()
            .filter(record -> record.getRecordType() == type)
            .filter(record -> record.getStatus() != FinancialRecordStatus.REJECTED)
            .filter(record -> record.getStatus() != FinancialRecordStatus.VOID)
            .filter(record -> record.getStatus() != FinancialRecordStatus.DRAFT)
            .map(FinancialRecord::getAmount)
            .reduce(ZERO, BigDecimal::add);
    }

    private FinancialRecordView view(FinancialRecord record) {
        return new FinancialRecordView(
            record.getId(), record.getBudgetLineId(), record.getServiceRequirementId(),
            record.getProposalId(), record.getParentRecordId(), record.getRecordType(),
            record.getStatus(), record.getAmount(), record.getReference(),
            record.getDescription(), record.getEffectiveDate(), record.getDueDate(),
            record.getCreatedBy(), record.getApprovedBy(), record.getApprovedAt(),
            record.getCreatedAt(), record.getUpdatedAt()
        );
    }

    private void validateCommand(
        CreateRecordCommand command,
        EventBudget budget,
        BudgetLine line
    ) {
        if (command.recordType() == null || command.amount() == null) {
            throw new IllegalArgumentException("Record type and amount are required.");
        }
        if (command.recordType() != FinancialRecordType.BUDGET_CHANGE
            && command.amount().compareTo(ZERO) < 0) {
            throw new IllegalArgumentException("Financial amount cannot be negative.");
        }
        if (!line.getEventBudgetId().equals(budget.getId())) {
            throw new IllegalArgumentException("Budget line does not belong to this event.");
        }
        if (command.parentRecordId() != null) {
            FinancialRecord parent = financialRecordPort
                .findFinancialRecordById(command.parentRecordId())
                .filter(item -> item.getEventBudgetId().equals(budget.getId()))
                .orElseThrow(() -> new IllegalArgumentException("Parent financial record not found."));
            if (command.recordType() == FinancialRecordType.PAYMENT
                && parent.getRecordType() != FinancialRecordType.INVOICE) {
                throw new IllegalArgumentException("Payments must reference an invoice.");
            }
            if (command.recordType() == FinancialRecordType.PAYMENT
                && !parent.getBudgetLineId().equals(line.getId())) {
                throw new IllegalArgumentException(
                    "Payment and invoice must use the same budget line.");
            }
        } else if (command.recordType() == FinancialRecordType.PAYMENT) {
            throw new IllegalArgumentException("Payments must reference an invoice.");
        }
        if (command.serviceRequirementId() != null) {
            ServiceRequirement service = serviceRequirementPort
                .findServiceRequirementById(command.serviceRequirementId())
                .orElseThrow(() -> new IllegalArgumentException("Service requirement not found."));
            if (!planPort.findCorporateEventPlanById(service.getPlanId())
                .map(plan -> plan.getEventId().equals(budget.getEventId()))
                .orElse(false)) {
                throw new IllegalArgumentException("Service does not belong to this event.");
            }
        }
    }

    private void synchronizeInvoiceStatus(EventBudget budget, FinancialRecord payment) {
        if (payment.getRecordType() != FinancialRecordType.PAYMENT) {
            return;
        }
        FinancialRecord invoice = financialRecordPort
            .findFinancialRecordById(payment.getParentRecordId())
            .orElseThrow(() -> new IllegalArgumentException("Invoice not found."));
        BigDecimal paid = financialRecordPort.findFinancialRecords(budget.getId()).stream()
            .filter(item -> item.getRecordType() == FinancialRecordType.PAYMENT)
            .filter(item -> invoice.getId().equals(item.getParentRecordId()))
            .filter(item -> item.getStatus() != FinancialRecordStatus.VOID)
            .map(FinancialRecord::getAmount)
            .reduce(ZERO, BigDecimal::add);
        if (paid.compareTo(invoice.getAmount()) > 0) {
            throw new IllegalArgumentException("Payment exceeds the invoice balance.");
        }
        invoice.setStatus(paid.compareTo(invoice.getAmount()) == 0
            ? FinancialRecordStatus.PAID
            : FinancialRecordStatus.PARTIALLY_PAID);
        financialRecordPort.saveFinancialRecord(invoice);
    }

    private void applyBudgetChange(EventBudget budget, FinancialRecord record) {
        BudgetLine line = requireLine(budget, record.getBudgetLineId());
        line.setAllocatedAmount(line.getAllocatedAmount().add(record.getAmount()));
        if (line.getAllocatedAmount().compareTo(ZERO) < 0) {
            throw new IllegalArgumentException(
                "Budget change cannot reduce allocation below zero.");
        }
        budgetPort.saveBudgetLine(line);
    }

    private FinancialRecordStatus defaultStatus(
        FinancialRecordType type,
        FinancialRecordStatus requested
    ) {
        if (requested != null) {
            return requested;
        }
        return switch (type) {
            case PAYMENT -> FinancialRecordStatus.PAID;
            case COMMITMENT, BUDGET_CHANGE -> FinancialRecordStatus.APPROVED;
            case INVOICE -> FinancialRecordStatus.ISSUED;
            default -> FinancialRecordStatus.DRAFT;
        };
    }

    private void applyApprovalMetadata(FinancialRecord record) {
        if (record.getStatus() == FinancialRecordStatus.APPROVED) {
            record.setApprovedBy(tenantContext.getUserId());
            record.setApprovedAt(Instant.now());
        }
    }

    private BudgetLine resolveOrCreateLine(
        EventBudget budget,
        ServiceRequirement service,
        Proposal proposal
    ) {
        if (service.getBudgetLineId() != null) {
            return requireLine(budget, service.getBudgetLineId());
        }
        BudgetLine line = new BudgetLine();
        line.setEventBudgetId(budget.getId());
        line.setLabel(service.getServiceName());
        line.setCategory(service.getCategory());
        line.setAllocatedAmount(proposal.getProposedAmount());
        line.setSortOrder(budgetPort.findBudgetLines(budget.getId()).size());
        BudgetLine saved = budgetPort.saveBudgetLine(line);
        service.setBudgetLineId(saved.getId());
        serviceRequirementPort.saveServiceRequirement(service);
        return saved;
    }

    private BudgetLine requireLine(EventBudget budget, UUID lineId) {
        return budgetPort.findBudgetLineById(lineId)
            .filter(line -> line.getEventBudgetId().equals(budget.getId()))
            .orElseThrow(() -> new IllegalArgumentException("Budget line not found."));
    }

    private EventBudget requireBudget(UUID eventId) {
        return budgetPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Create the event budget first."));
    }

    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new IllegalArgumentException("Event not found."));
    }

    private EventBudget draftBudget(UUID eventId) {
        EventBudget budget = new EventBudget();
        budget.setEventId(eventId);
        return budget;
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
