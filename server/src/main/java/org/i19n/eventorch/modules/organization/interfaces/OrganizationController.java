package org.i19n.eventorch.modules.organization.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.domain.model.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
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

    @GetMapping("/members")
    public ResponseEntity<ApiResponse<List<MemberDto>>> members() {
        UUID orgId = tenantContext.getOrganizationId();
        List<MemberDto> members = userRepository.findByOrganizationIdOrderByLastNameAscFirstNameAsc(orgId)
            .stream()
            .map(user -> new MemberDto(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail()
            ))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(members));
    }

    public record MemberDto(UUID id, String firstName, String lastName, String email) {}
}
