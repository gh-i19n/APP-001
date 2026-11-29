package org.i19n.eventorch.modules.providermgmt.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.hibernate.validator.constraints.URL;
import org.i19n.eventorch.modules.event.planning.application.ProcurementService;
import org.i19n.eventorch.modules.event.planning.interfaces.PublicQuoteRequestController;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.providermgmt.application.SupplierNetworkService;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.i19n.eventorch.modules.providermgmt.domain.model.SupplierProfile;
import org.i19n.eventorch.modules.providermgmt.interfaces.dto.ProviderResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/supplier-network")
@RequiredArgsConstructor
public class SupplierNetworkController {
    private final SupplierNetworkService network;
    private final ProcurementService procurement;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<RegistrationResponse>> register(@Valid @RequestBody Registration request) {
        var result = network.register(new SupplierNetworkService.RegisterSupplier(
            request.businessName(), request.category(), request.location(), request.contactEmail(),
            request.contactPhone(), request.website(), request.description(), request.firstName(),
            request.lastName(), request.email(), request.password()));
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(RegistrationResponse.from(result)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ProfileView>>> search(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) ProviderCategory category
    ) {
        return ResponseEntity.ok(ApiResponse.success(network.search(search, category).stream()
            .map(ProfileView::from).toList()));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<ProfileView>> me() {
        return ResponseEntity.ok(ApiResponse.success(ProfileView.from(network.myProfile())));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<ProfileView>> update(@Valid @RequestBody ProfileInput request) {
        return ResponseEntity.ok(ApiResponse.success(ProfileView.from(network.updateMyProfile(
            new SupplierNetworkService.ProfileDetails(request.businessName(), request.category(),
                request.location(), request.contactEmail(), request.contactPhone(),
                request.website(), request.description())))));
    }

    @PostMapping("/{supplierOrganizationId}/save")
    public ResponseEntity<ApiResponse<ProviderResponse>> saveForPlanner(@PathVariable UUID supplierOrganizationId) {
        return ResponseEntity.ok(ApiResponse.success(
            ProviderResponse.from(network.saveForPlanner(supplierOrganizationId))));
    }

    @GetMapping("/requests")
    public ResponseEntity<ApiResponse<List<ProcurementService.SupplierQuoteRequestSummary>>> requests() {
        return ResponseEntity.ok(ApiResponse.success(procurement.getSupplierQuoteRequests(
            network.requireOrganization("SUPPLIER_ORG"))));
    }

    @PostMapping("/requests/claim")
    public ResponseEntity<ApiResponse<Void>> claim(@Valid @RequestBody ClaimRequest request) {
        var profile = network.myProfile();
        procurement.claimQuoteRequest(request.token(), network.requireOrganization("SUPPLIER_ORG"),
            profile.getContactEmail(), profile.getBusinessName());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/requests/{candidateId}")
    public ResponseEntity<ApiResponse<ProcurementService.PublicQuoteRequest>> request(@PathVariable UUID candidateId) {
        return ResponseEntity.ok(ApiResponse.success(procurement.getSupplierQuoteRequest(candidateId,
            network.requireOrganization("SUPPLIER_ORG"))));
    }

    @PostMapping("/requests/{candidateId}/proposal")
    public ResponseEntity<ApiResponse<Void>> submit(@PathVariable UUID candidateId,
        @Valid @RequestBody PublicQuoteRequestController.SubmitQuoteRequest request) {
        procurement.submitSupplierQuoteRequest(candidateId, network.requireOrganization("SUPPLIER_ORG"),
            new ProcurementService.RecordProposalCommand(request.amount(), request.currency(),
                request.deliverySummary(), request.terms(), request.validUntil()));
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/requests/{candidateId}/decline")
    public ResponseEntity<ApiResponse<Void>> decline(@PathVariable UUID candidateId,
        @RequestBody(required = false) PublicQuoteRequestController.DeclineRequest request) {
        procurement.declineSupplierQuoteRequest(candidateId, network.requireOrganization("SUPPLIER_ORG"),
            request == null ? null : request.note());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    public record ProfileInput(
        @NotBlank @Size(max = 255) String businessName,
        @NotNull ProviderCategory category,
        @NotBlank @Size(max = 200) String location,
        @NotBlank @Email @Size(max = 320) String contactEmail,
        @NotBlank @Size(max = 30) String contactPhone,
        @URL @Size(max = 500) String website,
        String description
    ) {}

    public record Registration(
        @NotBlank @Size(max = 255) String businessName,
        @NotNull ProviderCategory category,
        @NotBlank @Size(max = 200) String location,
        @NotBlank @Email @Size(max = 320) String contactEmail,
        @NotBlank @Size(max = 30) String contactPhone,
        @URL @Size(max = 500) String website,
        String description,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @NotBlank @Email @Size(max = 320) String email,
        @NotBlank @Size(min = 8, max = 72) String password
    ) {}

    public record ClaimRequest(@NotBlank String token) {}

    public record ProfileView(UUID organizationId, String businessName, ProviderCategory category,
                              String location, String contactEmail, String contactPhone,
                              String website, String description) {
        static ProfileView from(SupplierProfile profile) {
            return new ProfileView(profile.getOrganizationId(), profile.getBusinessName(),
                profile.getCategory(), profile.getLocation(), profile.getContactEmail(),
                profile.getContactPhone(), profile.getWebsite(), profile.getDescription());
        }
    }
}
