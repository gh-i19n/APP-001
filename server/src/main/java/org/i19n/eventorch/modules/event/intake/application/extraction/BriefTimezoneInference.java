package org.i19n.eventorch.modules.event.intake.application.extraction;

import com.ibm.icu.util.TimeZone;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Infers an event timezone only when an explicitly named venue country maps to
 * one canonical timezone. A country with multiple zones needs a venue-specific
 * choice and is deliberately left unresolved.
 */
@Component
public class BriefTimezoneInference {
    private static final Map<String, String> COUNTRY_ALIASES = Map.of(
            "UK", "GB",
            "USA", "US",
            "UAE", "AE",
            "SOUTH KOREA", "KR");

    public Optional<String> inferUniqueCountryZone(String rawCountry) {
        String countryCode = toCountryCode(rawCountry);
        if (countryCode == null) return Optional.empty();

        Set<String> zones = TimeZone.getAvailableIDs(
                TimeZone.SystemTimeZoneType.CANONICAL, countryCode, null);
        if (zones.size() != 1) return Optional.empty();

        String zone = zones.iterator().next();
        try {
            return Optional.of(ZoneId.of(zone).getId());
        } catch (RuntimeException ignored) {
            return Optional.empty();
        }
    }

    private String toCountryCode(String rawCountry) {
        if (rawCountry == null || rawCountry.isBlank()) return null;
        String country = rawCountry.strip().replaceAll("[.,]+$", "").strip();
        String upper = country.toUpperCase(Locale.ROOT);
        String alias = COUNTRY_ALIASES.get(upper);
        if (alias != null) return alias;
        if (upper.length() == 2 && Arrays.asList(Locale.getISOCountries()).contains(upper)) {
            return upper;
        }

        for (String code : Locale.getISOCountries()) {
            String displayName = new Locale.Builder().setRegion(code).build()
                    .getDisplayCountry(Locale.ENGLISH);
            if (displayName.equalsIgnoreCase(country)) return code;
        }
        return null;
    }
}
