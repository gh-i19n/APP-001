package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ApprovalService;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ApprovalResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public (unauthenticated) endpoints for the client governance portal.
 * Access is controlled by the approval token — no session required.
 */
@RestController
@RequestMapping("/api/v1/governance")
@RequiredArgsConstructor
public class GovernancePortalController {

    private final ApprovalService approvalService;

    @GetMapping("/{token}")
    public ResponseEntity<ApiResponse<GovernanceApprovalView>> getApproval(
        @PathVariable String token
    ) {
        Approval a = approvalService.getByToken(token);
        return ResponseEntity.ok(ApiResponse.success(toView(a)));
    }

    @PostMapping("/{token}/decide")
    public ResponseEntity<ApiResponse<Void>> submitDecision(
        @PathVariable String token,
        @RequestBody DecisionRequest request
    ) {
        approvalService.recordDecision(token, request.decision(), request.comment());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    // ── View record (subset — token and requestedBy are not exposed to clients) ──

    public record GovernanceApprovalView(
        java.util.UUID id,
        String title,
        String description,
        org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus status,
        String recipientName,
        java.time.LocalDate dueDate,
        java.time.Instant expiresAt,
        String snapshotJson,
        boolean expired
    ) {}

    public record DecisionRequest(String decision, String comment) {}

    private GovernanceApprovalView toView(Approval a) {
        return new GovernanceApprovalView(
            a.getId(), a.getTitle(), a.getDescription(),
            a.getStatus(), a.getRecipientName(), a.getDueDate(),
            a.getExpiresAt(), a.getSnapshotJson(), a.isExpired()
        );
    }
}
