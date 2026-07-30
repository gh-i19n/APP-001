package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.BudgetVersionService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ApprovalResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BudgetResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Budget version history + the BUDGET approval workflow. Separate from
 * {@link BudgetController} to keep each controller within the size discipline.
 * Withdrawing a pending budget approval reuses the generic
 * {@code POST /approvals/{id}/withdraw} endpoint.
 */
@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/budget/versions")
@RequiredArgsConstructor
public class BudgetVersionController {

    private final BudgetVersionService budgetVersionService;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<BudgetVersionService.BudgetVersionView>>> list(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            budgetVersionService.listVersions(eventId)));
    }

    @PostMapping("/send-for-approval")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> sendForApproval(
        @PathVariable String eventId,
        @RequestBody SendForApprovalRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(ApprovalResponse.from(
            budgetVersionService.sendForApproval(eventId,
                new BudgetVersionService.SendForApprovalCommand(
                    request.recipientContactId(), request.title(),
                    request.description(), request.dueDate())))));
    }

    @PostMapping("/reopen")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<BudgetResponse>> reopen(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(
            BudgetResponse.from(budgetVersionService.reopen(eventId))));
    }

    public record SendForApprovalRequest(
        UUID recipientContactId,
        String title,
        String description,
        LocalDate dueDate
    ) {}
}
