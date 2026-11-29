package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ProcurementService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ProcurementRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ProcurementMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ProcurementWorkspaceResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** Exposes the new RFP workflow without invoking the legacy service catalog. */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination/procurement")
@RequiredArgsConstructor
public class ProcurementController {

    private final ProcurementService procurementService;

    /** Returns every package-centred RFP and vendor response for the event. */
    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<ProcurementWorkspaceResponse>> workspace(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            ProcurementWorkspaceResponse.from(procurementService.getWorkspace(eventId))));
    }

    /** Creates a draft RFP beneath one package service need. */
    @PostMapping("/packages/{packageId}/service-needs/{engagementId}/rfps")
    @PreAuthorize("@eventPerms.canSourceService(#eventId, #packageId, #engagementId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> create(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody ProcurementRequests.CreateRfp request
    ) {
        var command = new ProcurementService.CreateRfpCommand(
            request.title(), request.scope(), request.evaluationCriteria(),
            request.responseDeadline());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.createRfp(
                    eventId, packageId, engagementId, command).getId())));
    }

    /** Revises an RFP draft before it is issued to suppliers. */
    @PatchMapping("/rfps/{rfpId}")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> update(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @Valid @RequestBody ProcurementRequests.UpdateRfp request
    ) {
        var command = new ProcurementService.UpdateRfpCommand(
            request.title(), request.scope(), request.evaluationCriteria(),
            request.responseDeadline());
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.updateRfp(eventId, rfpId, command).getId())));
    }

    /** Adds a vendor from the provider directory to an RFP shortlist. */
    @PostMapping("/rfps/{rfpId}/candidates")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> shortlist(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @Valid @RequestBody ProcurementRequests.ShortlistVendor request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.shortlist(
                    eventId, rfpId, request.providerId()).getId())));
    }

    /** Removes a vendor that has not yet been invited from the RFP shortlist. */
    @DeleteMapping("/rfps/{rfpId}/candidates/{candidateId}")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<Void> removeShortlistedCandidate(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID candidateId
    ) {
        procurementService.removeShortlistedCandidate(eventId, rfpId, candidateId);
        return ResponseEntity.noContent().build();
    }

    /** Opens the RFP for supplier invitations. */
    @PostMapping("/rfps/{rfpId}/issue")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> issue(
        @PathVariable String eventId,
        @PathVariable UUID rfpId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.issue(eventId, rfpId).getId())));
    }

    /** Sends one issued RFP to one supplier through the configured email channel. */
    @PostMapping("/rfps/{rfpId}/candidates/{candidateId}/invite")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> inviteCandidate(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID candidateId,
        @Valid @RequestBody ProcurementRequests.InviteCandidate request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.inviteCandidate(
                    eventId, rfpId, candidateId, request.recipientEmail()).getId())));
    }

    /** Revokes one supplier's quote-request link. */
    @PostMapping("/rfps/{rfpId}/candidates/{candidateId}/revoke-invitation")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> revokeCandidateInvitation(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID candidateId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.revokeCandidateInvitation(eventId, rfpId, candidateId).getId())));
    }

    /** Extends an unanswered RFP deadline without restarting the sourcing record. */
    @PatchMapping("/rfps/{rfpId}/response-deadline")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> extendResponseDeadline(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @Valid @RequestBody ProcurementRequests.ExtendResponseDeadline request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.extendResponseDeadline(
                    eventId, rfpId, request.responseDeadline()).getId())));
    }

    /** Records a proposal received from one invited vendor. */
    @PostMapping("/rfps/{rfpId}/candidates/{candidateId}/proposal")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> proposal(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID candidateId,
        @Valid @RequestBody ProcurementRequests.RecordProposal request
    ) {
        var command = new ProcurementService.RecordProposalCommand(
            request.amount(), request.currency(), request.deliverySummary(),
            request.terms(), request.validUntil());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.recordProposal(
                    eventId, rfpId, candidateId, command).getId())));
    }

    /** Marks the preferred proposal for approval. */
    @PatchMapping("/rfps/{rfpId}/proposals/{proposalId}/recommend")
    @PreAuthorize("@eventPerms.canRfpAction(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> recommend(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID proposalId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.recommend(
                    eventId, rfpId, proposalId).getId())));
    }

    /** Returns the internal recommendation to its service owners. */
    @PatchMapping("/rfps/{rfpId}/return-recommendation")
    @PreAuthorize("@eventPerms.canApproveSupplierAward(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> returnRecommendation(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @Valid @RequestBody ProcurementRequests.ReturnRecommendation request
    ) {
        return ResponseEntity.ok(ApiResponse.success(new ProcurementMutationResponse(
            procurementService.returnRecommendation(eventId, rfpId, request.reason()).getId())));
    }

    /** Awards the recommended proposal and binds its vendor to the service need. */
    @PatchMapping("/rfps/{rfpId}/proposals/{proposalId}/award")
    @PreAuthorize("@eventPerms.canApproveSupplierAward(#eventId, #rfpId)")
    public ResponseEntity<ApiResponse<ProcurementMutationResponse>> award(
        @PathVariable String eventId,
        @PathVariable UUID rfpId,
        @PathVariable UUID proposalId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            new ProcurementMutationResponse(
                procurementService.award(eventId, rfpId, proposalId).getId())));
    }
}
