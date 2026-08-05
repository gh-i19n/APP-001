package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.FinancialControlService;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.FinancialRecordType;
import org.i19n.eventorch.modules.event.planning.domain.enums.FundingSource;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.FinancialControlResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/financial-control")
@RequiredArgsConstructor
public class FinancialControlController {

    private final FinancialControlService financialControlService;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<FinancialControlResponse>> get(
        @PathVariable String eventId
    ) {
        return ok(financialControlService.getSnapshot(eventId));
    }

    @PostMapping("/records")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<FinancialControlResponse>> create(
        @PathVariable String eventId,
        @RequestBody CreateFinancialRecordRequest request
    ) {
        return ok(financialControlService.createRecord(eventId, request.toCommand()));
    }

    @PutMapping("/records/{recordId}/status")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<FinancialControlResponse>> updateStatus(
        @PathVariable String eventId,
        @PathVariable UUID recordId,
        @RequestBody UpdateFinancialStatusRequest request
    ) {
        return ok(financialControlService.updateStatus(
            eventId, recordId, new FinancialControlService.UpdateStatusCommand(request.status())));
    }

    private ResponseEntity<ApiResponse<FinancialControlResponse>> ok(
        FinancialControlService.FinancialSnapshot snapshot
    ) {
        return ResponseEntity.ok(ApiResponse.success(FinancialControlResponse.from(snapshot)));
    }

    public record CreateFinancialRecordRequest(
        UUID budgetLineId,
        UUID serviceRequirementId,
        UUID parentRecordId,
        FinancialRecordType recordType,
        FinancialRecordStatus status,
        BigDecimal amount,
        String reference,
        String description,
        LocalDate effectiveDate,
        LocalDate dueDate,
        FundingSource fundingSource
    ) {
        FinancialControlService.CreateRecordCommand toCommand() {
            return new FinancialControlService.CreateRecordCommand(
                budgetLineId, serviceRequirementId, parentRecordId, recordType,
                status, amount, reference, description, effectiveDate, dueDate,
                fundingSource
            );
        }
    }

    public record UpdateFinancialStatusRequest(FinancialRecordStatus status) {}
}
