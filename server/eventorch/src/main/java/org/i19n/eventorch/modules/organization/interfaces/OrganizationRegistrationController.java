package org.i19n.eventorch.modules.organization.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.organization.application.OrganizationRegistrationService;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegisterOrganizationRequest;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OrganizationRegistrationController {

    private final OrganizationRegistrationService registrationService;

    @PostMapping("/authentication/register")
    public ResponseEntity<ApiResponse<RegistrationResponse>> registerOrganization(
        @Valid @RequestBody RegisterOrganizationRequest request
    ) {
        RegistrationResponse response = registrationService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(response));
    }
}
