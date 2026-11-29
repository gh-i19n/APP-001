package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ApprovalService;
import org.i19n.eventorch.modules.event.planning.application.ConceptApprovalSnapshotService;
import org.i19n.eventorch.modules.event.planning.application.ConceptCoordinationHandoverService;
import org.i19n.eventorch.modules.event.planning.application.EventIdResolver;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ApprovalResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/approvals")
@RequiredArgsConstructor
public class ApprovalController {

    private final ApprovalService approvalService;
    private final EventIdResolver eventIdResolver;
    private final ConceptApprovalSnapshotService conceptApprovalSnapshotService;
    private final TenantContext tenantContext;
    private final ConceptCoordinationHandoverService handoverService;
    private final ApplicationTime applicationTime;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<ApprovalResponse>>> list(@PathVariable String eventId) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        List<ApprovalResponse> items = approvalService.listByEvent(resolvedId)
            .stream().map(this::toResponse).toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    /**
     * Lets the planner preview exactly what the client will see before
     * sending an EVENT_PLAN approval request — the same data
     * {@link ApprovalService#send} authoritatively attaches to the approval.
     */
    @GetMapping("/concept-summary")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<ConceptApprovalSnapshotService.ConceptApprovalSnapshot>> conceptSummary(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        return ResponseEntity.ok(ApiResponse.success(conceptApprovalSnapshotService.buildSnapshot(resolvedId)));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> create(
        @PathVariable String eventId,
        @RequestBody CreateApprovalRequest request
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Approval a = approvalService.create(resolvedId, new ApprovalService.CreateApprovalCommand(
            request.subjectType(), request.subjectId(), request.title(), request.description(),
            tenantContext.getUserId(), request.recipientContactId(), request.dueDate()));
        return ResponseEntity.ok(ApiResponse.success(toResponse(a)));
    }

    @PutMapping("/{approvalId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> update(
        @PathVariable String eventId,
        @PathVariable UUID approvalId,
        @RequestBody UpdateApprovalRequest request
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Approval a = approvalService.update(resolvedId, approvalId, new ApprovalService.UpdateApprovalCommand(
            request.title(), request.description(),
            request.recipientContactId(), request.dueDate()));
        return ResponseEntity.ok(ApiResponse.success(toResponse(a)));
    }

    @PostMapping("/{approvalId}/send")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> send(
        @PathVariable String eventId,
        @PathVariable UUID approvalId,
        @RequestBody SendApprovalRequest request
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Approval a = approvalService.send(resolvedId, approvalId, request.snapshotJson());
        return ResponseEntity.ok(ApiResponse.success(toResponse(a)));
    }

    @PostMapping("/concept-request")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> sendConcept(
        @PathVariable String eventId,
        @RequestBody SendConceptApprovalRequest request
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Approval approval = approvalService.sendConceptApproval(
            resolvedId,
            new ApprovalService.SendConceptApprovalCommand(
                request.clientRequestKey(),
                request.recipientContactIds(),
                request.description(),
                request.dueDate(),
                tenantContext.getUserId()));
        return ResponseEntity.ok(ApiResponse.success(toResponse(approval)));
    }

    @PostMapping("/concept/handover/retry")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<Void>> retryConceptHandover(@PathVariable String eventId) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        approvalService.requireApprovedConcept(resolvedId);
        handoverService.handOffApprovedConcept(resolvedId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/{approvalId}/withdraw")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> withdraw(
        @PathVariable String eventId,
        @PathVariable UUID approvalId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        return ResponseEntity.ok(ApiResponse.success(toResponse(approvalService.withdraw(resolvedId, approvalId))));
    }

    @PostMapping("/{approvalId}/recipients")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ApprovalResponse>> addRecipient(
        @PathVariable String eventId,
        @PathVariable UUID approvalId,
        @RequestBody AddRecipientRequest request
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        approvalService.addRecipient(resolvedId, approvalId, request.contactId());
        return ResponseEntity.ok(ApiResponse.success(
            toResponse(approvalService.get(resolvedId, approvalId))));
    }

    @DeleteMapping("/{approvalId}/recipients/{recipientId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<Void>> removeRecipient(
        @PathVariable String eventId,
        @PathVariable UUID approvalId,
        @PathVariable UUID recipientId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        approvalService.removeRecipient(resolvedId, approvalId, recipientId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    // ── Request records ──────────────────────────────────────────────────────

    public record CreateApprovalRequest(
        ApprovalSubjectType subjectType,
        UUID subjectId,
        String title,
        String description,
        UUID recipientContactId,
        LocalDate dueDate
    ) {}

    public record UpdateApprovalRequest(
        String title,
        String description,
        UUID recipientContactId,
        LocalDate dueDate
    ) {}

    public record SendApprovalRequest(String snapshotJson) {}

    public record SendConceptApprovalRequest(
        UUID clientRequestKey,
        List<UUID> recipientContactIds,
        String description,
        LocalDate dueDate
    ) {}

    public record AddRecipientRequest(UUID contactId) {}

    // ── Mapper ───────────────────────────────────────────────────────────────

    private ApprovalResponse toResponse(Approval a) {
        return ApprovalResponse.from(a, approvalService.recipientsOf(a.getId()), applicationTime.now());
    }
}
