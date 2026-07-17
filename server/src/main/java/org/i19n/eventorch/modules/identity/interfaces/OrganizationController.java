package org.i19n.eventorch.modules.identity.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.OrganizationMemberService;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organization")
@RequiredArgsConstructor
public class OrganizationController {

    private final OrganizationMemberService memberService;
    private final TenantContext tenantContext;

    @GetMapping("/members")
    @PreAuthorize("@organizationPerms.isMember()")
    public ResponseEntity<ApiResponse<List<OrganizationMemberService.MemberDto>>> members() {
        return ResponseEntity.ok(ApiResponse.success(memberService.listMembers(tenantContext.getOrganizationId())));
    }

    @PostMapping("/members")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<OrganizationMemberService.MemberDto>> addMember(
        @RequestBody CreateMemberRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            memberService.addMember(tenantContext.getOrganizationId(), request.email(), OrgRole.valueOf(request.role()))));
    }

    @PatchMapping("/members/{memberId}")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<OrganizationMemberService.MemberDto>> updateMember(
        @PathVariable UUID memberId,
        @RequestBody UpdateMemberRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            memberService.updateMemberRole(tenantContext.getOrganizationId(), memberId, OrgRole.valueOf(request.role()))));
    }

    @DeleteMapping("/members/{memberId}")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<Void> removeMember(@PathVariable UUID memberId) {
        memberService.removeMember(tenantContext.getOrganizationId(), memberId);
        return ResponseEntity.noContent().build();
    }

    public record CreateMemberRequest(String email, String role) {}
    public record UpdateMemberRequest(String role) {}
}
