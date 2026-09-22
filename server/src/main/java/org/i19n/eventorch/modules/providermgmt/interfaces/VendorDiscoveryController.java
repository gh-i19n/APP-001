package org.i19n.eventorch.modules.providermgmt.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.providermgmt.application.discovery.VendorCategory;
import org.i19n.eventorch.modules.providermgmt.application.discovery.VendorDiscoveryException;
import org.i19n.eventorch.modules.providermgmt.application.discovery.VendorDiscoveryService;
import org.i19n.eventorch.modules.providermgmt.application.discovery.VendorSearchRequest;
import org.i19n.eventorch.modules.providermgmt.application.discovery.VendorSearchResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Locale;

@RestController
@RequestMapping("/api/vendors")
@RequiredArgsConstructor
public class VendorDiscoveryController {
    private final VendorDiscoveryService discoveryService;

    @GetMapping("/search")
    public ResponseEntity<ApiResponse<VendorSearchResponse>> search(
        @RequestParam String category,
        @RequestParam(required = false) Double lat,
        @RequestParam(required = false) Double lng,
        @RequestParam(required = false) String location,
        @RequestParam(defaultValue = "10000") int radius,
        @RequestParam(required = false) String keyword,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        if ((lat == null) != (lng == null) || (lat == null && (location == null || location.isBlank()))) {
            return error(HttpStatus.BAD_REQUEST, "Provide both lat and lng, or a location.");
        }
        if (radius < 100 || radius > 50_000 || page < 0 || size < 1 || size > 50) {
            return error(HttpStatus.BAD_REQUEST, "Radius must be 100–50,000 metres; page must be non-negative and size 1–50.");
        }
        VendorCategory parsed;
        try { parsed = VendorCategory.valueOf(category.trim().toUpperCase(Locale.ROOT)); }
        catch (IllegalArgumentException exception) { return error(HttpStatus.BAD_REQUEST, "Unsupported supplier category: " + category); }
        try {
            return ResponseEntity.ok(ApiResponse.success(discoveryService.search(
                new VendorSearchRequest(parsed, lat, lng, location, radius, keyword, page, size))));
        } catch (VendorDiscoveryException exception) {
            return error(HttpStatus.BAD_GATEWAY, exception.getMessage());
        }
    }

    private ResponseEntity<ApiResponse<VendorSearchResponse>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(ApiResponse.error(message));
    }
}
