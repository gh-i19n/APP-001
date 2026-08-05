package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ProposalService;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ProposalResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/services/{serviceId}/proposals")
@RequiredArgsConstructor
public class ProposalController {

    private final ProposalService proposalService;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<ProposalResponse>>> list(
        @PathVariable String eventId,
        @PathVariable UUID serviceId
    ) {
        List<ProposalResponse> items = proposalService.listByServiceRequirement(eventId, serviceId)
            .stream().map(ProposalController::toResponse).toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @PostMapping("/{proposalId}/review")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ProposalResponse>> markUnderReview(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId
    ) {
        Proposal p = proposalService.markUnderReview(eventId, serviceId, proposalId);
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @PostMapping("/{proposalId}/accept")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ProposalResponse>> accept(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId,
        @RequestBody ReviewDecisionRequest request
    ) {
        Proposal p = proposalService.accept(eventId, serviceId, proposalId, request.notes());
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @PostMapping("/{proposalId}/reject")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ProposalResponse>> reject(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId,
        @RequestBody ReviewDecisionRequest request
    ) {
        Proposal p = proposalService.reject(eventId, serviceId, proposalId, request.notes());
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    public record ReviewDecisionRequest(String notes) {}

    // ── Mapper ───────────────────────────────────────────────────────────────

    private static ProposalResponse toResponse(Proposal p) {
        return new ProposalResponse(
            p.getId(), p.getServiceRequirementId(), p.getProviderId(),
            p.getOfferingId(), p.getInvitationId(), p.getTitle(),
            p.getProposedScope(), p.getProposedAmount(), p.getCurrency(),
            p.getValidUntil(), p.getStatus(), p.getTerms(),
            p.getSubmittedAt(), p.getReviewedBy(), p.getReviewedAt(),
            p.getReviewNotes(), p.getVersion(), p.getCreatedAt(), p.getUpdatedAt()
        );
    }
}
