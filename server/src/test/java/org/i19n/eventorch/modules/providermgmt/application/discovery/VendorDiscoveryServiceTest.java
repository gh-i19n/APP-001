package org.i19n.eventorch.modules.providermgmt.application.discovery;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class VendorDiscoveryServiceTest {
    private final VendorSearchRequest request = new VendorSearchRequest(
        VendorCategory.CATERING, 6.5244, 3.3792, "Lagos", 10_000, null, 0, 20);

    @Test
    void returnsNormalizedGeoapifyListings() {
        VendorDiscoveryService service = new VendorDiscoveryService(List.of(provider(List.of(
            result("Tasty Events", "geo-1", 6.5244, 3.3792),
            result("Lagos Catering Co", "geo-2", 6.53, 3.39)))));

        VendorSearchResponse response = service.search(request);

        assertThat(response.totalCount()).isEqualTo(2);
        assertThat(response.content()).extracting(VendorResult::sourceProvider).containsOnly(VendorSource.GEOAPIFY);
    }

    @Test
    void reportsUnavailableWhenGeoapifyFails() {
        VendorDiscoveryService service = new VendorDiscoveryService(List.of(failingProvider()));

        assertThatThrownBy(() -> service.search(request)).isInstanceOf(VendorDiscoveryException.class);
    }

    private static VendorSearchProvider provider(List<VendorResult> results) {
        return new VendorSearchProvider() {
            @Override public VendorSource source() { return VendorSource.GEOAPIFY; }
            @Override public List<VendorResult> search(VendorSearchRequest ignored) { return results; }
        };
    }
    private static VendorSearchProvider failingProvider() {
        return new VendorSearchProvider() {
            @Override public VendorSource source() { return VendorSource.GEOAPIFY; }
            @Override public List<VendorResult> search(VendorSearchRequest ignored) { throw new VendorDiscoveryException("down", null); }
        };
    }
    private static VendorResult result(String name, String id, double lat, double lng) {
        return new VendorResult(name, VendorCategory.CATERING, "Lagos", null, null, null, null, VendorSource.GEOAPIFY, id, lat, lng);
    }
}
