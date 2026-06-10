package org.i19n.eventorch.modules.organization.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.model.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organization")
@RequiredArgsConstructor
public class OrganizationController {

    private final UserRepository userRepository;
    private final TenantContext tenantContext;
    private final PasswordEncoder passwordEncoder;

    @GetMapping("/members")
    public ResponseEntity<ApiResponse<List<MemberDto>>> members() {
        UUID orgId = tenantContext.getOrganizationId();
        List<MemberDto> members = userRepository.findByOrganizationIdOrderByLastNameAscFirstNameAsc(orgId)
            .stream()
            .map(user -> new MemberDto(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getRole()
            ))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(members));
    }

    @PostMapping("/members")
    public ResponseEntity<ApiResponse<MemberDto>> addMember(@RequestBody CreateMemberRequest request) {
        UUID orgId = tenantContext.getOrganizationId();
        User user = new User();
        user.setOrganizationId(orgId);
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        user.setRole("ORG_MEMBER");
        User saved = userRepository.save(user);
        MemberDto dto = new MemberDto(saved.getId(), saved.getFirstName(), saved.getLastName(), saved.getEmail(), saved.getRole());
        return ResponseEntity.ok(ApiResponse.success(dto));
    }

    @PatchMapping("/members/{memberId}")
    public ResponseEntity<ApiResponse<MemberDto>> updateMember(
        @PathVariable UUID memberId,
        @RequestBody UpdateMemberRequest request
    ) {
        UUID orgId = tenantContext.getOrganizationId();
        if (!"ORG_ADMIN".equals(request.role()) && !"ORG_MEMBER".equals(request.role())) {
            throw new IllegalArgumentException("Role must be ORG_ADMIN or ORG_MEMBER");
        }
        User user = userRepository.findByIdAndOrganizationId(memberId, orgId)
            .orElseThrow(() -> new IllegalArgumentException("Member not found: " + memberId));
        user.setRole(request.role());
        User saved = userRepository.save(user);
        return ResponseEntity.ok(ApiResponse.success(new MemberDto(saved.getId(), saved.getFirstName(), saved.getLastName(), saved.getEmail(), saved.getRole())));
    }

    @DeleteMapping("/members/{memberId}")
    public ResponseEntity<Void> removeMember(@PathVariable UUID memberId) {
        UUID orgId = tenantContext.getOrganizationId();
        User user = userRepository.findByIdAndOrganizationId(memberId, orgId)
            .orElseThrow(() -> new IllegalArgumentException("Member not found: " + memberId));
        userRepository.delete(user);
        return ResponseEntity.noContent().build();
    }

    public record MemberDto(UUID id, String firstName, String lastName, String email, String role) {}
    public record CreateMemberRequest(String firstName, String lastName, String email, String role) {}
    public record UpdateMemberRequest(String role) {}
}
