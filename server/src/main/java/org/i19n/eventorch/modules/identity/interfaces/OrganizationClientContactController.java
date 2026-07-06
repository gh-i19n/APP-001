package org.i19n.eventorch.modules.identity.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.identity.application.OrganizationClientContactService;
import org.i19n.eventorch.modules.identity.interfaces.dto.CreateOrganizationClientContactRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.OrganizationClientContactResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organization/client-contacts")
@RequiredArgsConstructor
public class OrganizationClientContactController {

    private final OrganizationClientContactService contactService;
    private final TenantContext tenantContext;

    @GetMapping
    @PreAuthorize("@organizationPerms.isMember()")
    public ResponseEntity<ApiResponse<List<OrganizationClientContactResponse>>> list() {
        List<OrganizationClientContactResponse> contacts = contactService
            .list(tenantContext.getOrganizationId())
            .stream()
            .map(OrganizationClientContactResponse::from)
            .toList();
        return ResponseEntity.ok(ApiResponse.success(contacts));
    }

    @PostMapping
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<OrganizationClientContactResponse>> add(
        @Valid @RequestBody CreateOrganizationClientContactRequest request
    ) {
        var contact = contactService.add(
            tenantContext.getOrganizationId(),
            request.name(),
            request.email(),
            request.role()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(OrganizationClientContactResponse.from(contact)));
    }

    @DeleteMapping("/{contactId}")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<Void> remove(@PathVariable UUID contactId) {
        contactService.remove(tenantContext.getOrganizationId(), contactId);
        return ResponseEntity.noContent().build();
    }
}
