package org.i19n.eventorch.modules.providermgmt.application.discovery;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Geoapify Places adapter for discovery-only external listings. */
@Component
@RequiredArgsConstructor
@Slf4j
public class GeoapifyVendorProvider implements VendorSearchProvider {
    private final RestClient vendorDiscoveryRestClient;
    private final VendorDiscoveryProperties properties;
    private final VendorCategoryCatalog categories;

    @Override
    public VendorSource source() {
        return VendorSource.GEOAPIFY;
    }

    @Override
    public List<VendorResult> search(VendorSearchRequest request) {
        if (properties.geoapifyApiKey() == null || properties.geoapifyApiKey().isBlank()) {
            throw new VendorDiscoveryException("Geoapify is not configured", null);
        }
        long started = System.nanoTime();
        try {
            SearchArea searchArea = request.latitude() == null
                    ? geocodeBoundary(request.location())
                    : SearchArea.around(request.latitude(), request.longitude(), request.radiusMetres());
            VendorCategoryMapping mapping = categories.forCategory(request.category());
            JsonNode response = vendorDiscoveryRestClient.get().uri(builder -> builder
                    .scheme("https").host("api.geoapify.com").path("/v2/places")
                    .queryParam("categories", mapping.geoapifyCategories())
                    .queryParam("filter", searchArea.filter())
                    .queryParamIfPresent("bias", searchArea.bias())
                    .queryParam("limit", Math.min(request.size() * (request.page() + 1), 500))
                    .queryParamIfPresent("name", optionalKeyword(request.keyword()))
                    .queryParam("apiKey", properties.geoapifyApiKey())
                    .build()).retrieve().body(JsonNode.class);
            List<VendorResult> results = new ArrayList<>();
            for (JsonNode feature : response.path("features"))
                results.add(toResult(feature, request.category()));
            log.info("vendor_discovery source=GEOAPIFY category={} count={} latencyMs={}", request.category(),
                    results.size(), elapsedMillis(started));
            return results;
        } catch (VendorDiscoveryException exception) {
            log.warn("vendor_discovery source=GEOAPIFY category={} failed reason={} latencyMs={}", request.category(),
                    exception.getMessage(), elapsedMillis(started));
            throw exception;
        } catch (RestClientResponseException exception) {
            log.warn("vendor_discovery source=GEOAPIFY category={} failed upstreamStatus={} latencyMs={}",
                    request.category(), exception.getStatusCode().value(), elapsedMillis(started));
            throw new VendorDiscoveryException(
                    "Geoapify rejected the supplier search (HTTP " + exception.getStatusCode().value() + ")",
                    exception);
        } catch (RestClientException exception) {
            log.warn("vendor_discovery source=GEOAPIFY category={} failed transport={} latencyMs={}",
                    request.category(), exception.getClass().getSimpleName(), elapsedMillis(started));
            throw new VendorDiscoveryException("Geoapify could not be reached", exception);
        }
    }

    private SearchArea geocodeBoundary(String location) {
        JsonNode response = vendorDiscoveryRestClient.get().uri(builder -> builder
                .scheme("https").host("api.geoapify.com").path("/v1/geocode/search")
                .queryParam("text", location)
                .queryParam("type", "locality")
                .queryParam("bias", "countrycode:ng")
                .queryParam("limit", 1)
                .queryParam("apiKey", properties.geoapifyApiKey())
                .build())
                .retrieve().body(JsonNode.class);
        JsonNode place = response.path("features").path(0).path("properties");
        String placeId = place.path("place_id").asString();
        if (placeId.isBlank()) {
            throw new VendorDiscoveryException("Geoapify could not find that city or area", null);
        }
        return SearchArea.inside(placeId);
    }

    private VendorResult toResult(JsonNode feature, VendorCategory category) {
        JsonNode properties = feature.path("properties");
        return new VendorResult(properties.path("name").asString("Unnamed supplier"), category,
                properties.path("formatted").asString(null), properties.path("contact").path("phone").asString(null), null,
                null, null,
            source(), properties.path("place_id").asString(), decimal(properties, "lat"), decimal(properties, "lon"));
    }

    private static Optional<String> optionalKeyword(String value) {
        return value == null || value.isBlank() ? Optional.empty() : Optional.of(value.trim());
    }

    private static Double decimal(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.path(field).asDouble() : null;
    }

    private static long elapsedMillis(long started) {
        return (System.nanoTime() - started) / 1_000_000;
    }

    private record SearchArea(String filter, Optional<String> bias) {
        private static SearchArea inside(String placeId) {
            return new SearchArea("place:" + placeId, Optional.empty());
        }

        private static SearchArea around(double latitude, double longitude, int radiusMetres) {
            return new SearchArea(
                    "circle:" + longitude + "," + latitude + "," + radiusMetres,
                    Optional.of("proximity:" + longitude + "," + latitude));
        }
    }
}
