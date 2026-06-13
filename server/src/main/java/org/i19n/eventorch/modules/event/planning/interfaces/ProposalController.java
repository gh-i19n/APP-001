package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ProposalService;
import org.i19n.eventorch.modules.event.planning.domain.planning.Proposal;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ProposalResponse;
import org.i19n.eventorch.shared.ApiResponse;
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

import java.math.BigDecimal;
import java.time.LocalDate;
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
        List<ProposalResponse> items = proposalService.listByServiceRequirement(serviceId)
            .stream().map(this::toResponse).toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> create(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @RequestBody CreateProposalRequest request
    ) {
        Proposal p = proposalService.create(serviceId, new ProposalService.CreateProposalCommand(
            request.providerId(), request.offeringId(), request.invitationId(),
            request.title(), request.proposedScope(), request.proposedAmount(),
            request.currency(), request.validUntil(), request.terms()));
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @PutMapping("/{proposalId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> update(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId,
        @RequestBody UpdateProposalRequest request
    ) {
        Proposal p = proposalService.update(proposalId, new ProposalService.UpdateProposalCommand(
            request.title(), request.proposedScope(), request.proposedAmount(),
            request.currency(), request.validUntil(), request.terms()));
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @PostMapping("/{proposalId}/submit")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> submit(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId
    ) {
        return ResponseEntity.ok(ApiResponse.success(toResponse(proposalService.submit(proposalId))));
    }

    @PostMapping("/{proposalId}/review")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> markUnderReview(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId
    ) {
        return ResponseEntity.ok(ApiResponse.success(toResponse(proposalService.markUnderReview(proposalId))));
    }

    @PostMapping("/{proposalId}/accept")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> accept(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId,
        @RequestBody ReviewDecisionRequest request
    ) {
        Proposal p = proposalService.accept(proposalId, request.reviewerId(), request.notes());
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @PostMapping("/{proposalId}/reject")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> reject(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId,
        @RequestBody ReviewDecisionRequest request
    ) {
        Proposal p = proposalService.reject(proposalId, request.reviewerId(), request.notes());
        return ResponseEntity.ok(ApiResponse.success(toResponse(p)));
    }

    @DeleteMapping("/{proposalId}/withdraw")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ProposalResponse>> withdraw(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID proposalId
    ) {
        return ResponseEntity.ok(ApiResponse.success(toResponse(proposalService.withdraw(proposalId))));
    }

    // ── Request records ──────────────────────────────────────────────────────

    public record CreateProposalRequest(
        UUID providerId,
        UUID offeringId,
        UUID invitationId,
        String title,
        String proposedScope,
        BigDecimal proposedAmount,
        String currency,
        LocalDate validUntil,
        String terms
    ) {}

    public record UpdateProposalRequest(
        String title,
        String proposedScope,
        BigDecimal proposedAmount,
        String currency,
        LocalDate validUntil,
        String terms
    ) {}

    public record ReviewDecisionRequest(UUID reviewerId, String notes) {}

    // ── Mapper ───────────────────────────────────────────────────────────────

    private ProposalResponse toResponse(Proposal p) {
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
