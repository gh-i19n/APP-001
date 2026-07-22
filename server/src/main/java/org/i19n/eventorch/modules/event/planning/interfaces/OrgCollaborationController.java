package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.PortfolioWorkService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OrgPlanningIssueResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OrgWorkItemResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Org-wide collaboration reads — unlike {@link CollaborationController},
 * not path-keyed to one event, so it lives at its own route rather than
 * being appended there. Gated by org membership only
 * ({@code @organizationPerms.isMember()}, the same check
 * {@code /api/v1/organization/members} uses), not a per-event ACL — every
 * item returned here already belongs to an event in the caller's own
 * organization by construction (see PortfolioWorkService).
 */
@RestController
@RequestMapping("/api/v1/organization/collaboration")
@RequiredArgsConstructor
public class OrgCollaborationController {

    private final PortfolioWorkService portfolioWorkService;
    private final TenantContext tenantContext;

    @GetMapping("/my-work")
    @PreAuthorize("@organizationPerms.isMember()")
    public ResponseEntity<ApiResponse<List<OrgWorkItemResponse>>> myWork() {
        var items = portfolioWorkService.listMyWorkAcrossOrg(
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        );
        return ResponseEntity.ok(
            ApiResponse.success(items.stream().map(OrgWorkItemResponse::from).toList())
        );
    }

    /** Clarification/conflict issues assigned to the caller, across every event in the org. */
    @GetMapping("/my-issues")
    @PreAuthorize("@organizationPerms.isMember()")
    public ResponseEntity<ApiResponse<List<OrgPlanningIssueResponse>>> myIssues() {
        var issues = portfolioWorkService.listMyAssignedIssuesAcrossOrg(
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        );
        return ResponseEntity.ok(
            ApiResponse.success(issues.stream().map(OrgPlanningIssueResponse::from).toList())
        );
    }

    /** Unassigned clarification/conflict issues across the org — an event-level blocker nobody's claimed. */
    @GetMapping("/unassigned-issues")
    @PreAuthorize("@organizationPerms.isMember()")
    public ResponseEntity<ApiResponse<List<OrgPlanningIssueResponse>>> unassignedIssues() {
        var issues = portfolioWorkService.listUnassignedIssuesAcrossOrg(
            tenantContext.getOrganizationId()
        );
        return ResponseEntity.ok(
            ApiResponse.success(issues.stream().map(OrgPlanningIssueResponse::from).toList())
        );
    }
}
