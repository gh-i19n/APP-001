package org.i19n.eventorch.modules.providermgmt.application.discovery;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/** Aggregates independent provider listings without turning them into provider records. */
@Service
@RequiredArgsConstructor
public class VendorDiscoveryService {
    private final List<VendorSearchProvider> providers;

    public VendorSearchResponse search(VendorSearchRequest request) {
        List<VendorResult> merged = providers.stream()
            .flatMap(provider -> provider.search(request).stream())
            .sorted(Comparator.comparing(VendorResult::rating, Comparator.nullsLast(Comparator.reverseOrder())))
            .collect(ArrayList::new, (results, candidate) -> {
                if (results.stream().noneMatch(existing -> duplicates(existing, candidate))) results.add(candidate);
            }, ArrayList::addAll);
        int from = Math.min(request.page() * request.size(), merged.size());
        int to = Math.min(from + request.size(), merged.size());
        return new VendorSearchResponse(request.category(), List.copyOf(merged.subList(from, to)), merged.size(), request.page(), request.size());
    }

    private static boolean duplicates(VendorResult left, VendorResult right) {
        if (!normalize(left.name()).equals(normalize(right.name()))) return false;
        if (left.latitude() == null || left.longitude() == null || right.latitude() == null || right.longitude() == null) return false;
        return distanceMetres(left.latitude(), left.longitude(), right.latitude(), right.longitude()) <= 50;
    }
    private static String normalize(String value) { return value == null ? "" : value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", ""); }
    private static double distanceMetres(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
