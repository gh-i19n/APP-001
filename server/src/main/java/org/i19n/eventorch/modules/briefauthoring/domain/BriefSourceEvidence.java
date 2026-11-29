package org.i19n.eventorch.modules.briefauthoring.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.ResolverStyle;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/** Checks literal evidence and a small set of unambiguous typed representations. */
public final class BriefSourceEvidence {
    private BriefSourceEvidence() {}
    private static final Pattern NUMBER = Pattern.compile("(?<![\\d.])[0-9]+(?:[, \\u00a0][0-9]{3})*(?:\\.[0-9]{1,2})?(?![\\d.])");
    private static final Pattern RANGE = Pattern.compile("(?i)\\d[\\d, .]*(?:-|–|—|\\bto\\b|\\band\\b)\\s*(?:[A-Z]{3}\\s*)?[$£€¥₦]?\\s*\\d");
    private static final Pattern NAMED_DATE = Pattern.compile("(?i)\\b(?:\\d{1,2} (?:[a-z]+) \\d{4}|[a-z]+ \\d{1,2},? \\d{4})\\b");
    private static final List<DateTimeFormatter> DATES = List.of("d MMMM uuuu", "d MMM uuuu", "MMMM d, uuuu", "MMMM d uuuu", "MMM d, uuuu", "MMM d uuuu")
        .stream().map(p -> new DateTimeFormatterBuilder().parseCaseInsensitive().appendPattern(p)
            .toFormatter(Locale.ENGLISH).withResolverStyle(ResolverStyle.STRICT)).toList();
    private static final Map<String, String> SYMBOLS = Map.of("NGN", "₦", "EUR", "€", "INR", "₹");
    private static final Map<String, List<String>> CURRENCIES = Map.of(
        "USD", List.of("us dollars", "us dollar", "u.s. dollars", "united states dollars"),
        "GBP", List.of("british pounds", "british pound", "pounds sterling", "pound sterling"),
        "NGN", List.of("nigerian naira", "naira"),
        "CNY", List.of("chinese yuan", "renminbi"), "EUR", List.of("euros", "euro"));

    public static boolean supports(BriefField key, String value, String quote, String source) {
        if (value == null || quote == null || quote.isBlank() || quote.length() > 4000 || !source.contains(quote)) return false;
        if (key == BriefField.BUDGET || key == BriefField.ONSITE_COUNT || key == BriefField.ONLINE_COUNT) {
            try {
                BigDecimal expected = new BigDecimal(value);
                var amounts = NUMBER.matcher(quote);
                while (amounts.find()) {
                    if (new BigDecimal(amounts.group().replaceAll("[, \\u00a0]", "")).compareTo(expected) == 0
                        && outsideRange(source, quote, amounts.start(), amounts.end())) return true;
                }
            } catch (NumberFormatException ignored) { }
            return false;
        }
        if (key == BriefField.START_DATE || key == BriefField.END_DATE) {
            if (literal(value, quote)) return true;
            var dates = NAMED_DATE.matcher(quote);
            while (dates.find()) for (var format : DATES) {
                try {
                    if (LocalDate.parse(dates.group(), format).toString().equals(value)) return true;
                } catch (RuntimeException ignored) { }
            }
            return false;
        }
        if (key == BriefField.CURRENCY) {
            String code = value.toUpperCase(Locale.ROOT);
            return Pattern.compile("(?i)(?<![a-z])" + Pattern.quote(code) + "(?![a-z])").matcher(quote).find()
                || (SYMBOLS.containsKey(code) && quote.contains(SYMBOLS.get(code)))
                || CURRENCIES.getOrDefault(code, List.of()).stream().anyMatch(name -> literal(name, quote));
        }
        return literal(value, quote);
    }

    private static boolean literal(String value, String quote) {
        return Pattern.compile("(?iu)(?<![\\p{L}\\p{N}])" + Pattern.quote(value) + "(?![\\p{L}\\p{N}])").matcher(quote).find();
    }

    /** A quotation of one endpoint cannot turn a source range into an exact planning value. */
    private static boolean outsideRange(String source, String quote, int from, int to) {
        for (int at = source.indexOf(quote); at >= 0; at = source.indexOf(quote, at + 1)) {
            var numbers = NUMBER.matcher(source);
            boolean wholeNumber = false;
            while (numbers.find()) {
                if (numbers.start() == at + from && numbers.end() == at + to) { wholeNumber = true; break; }
            }
            if (!wholeNumber) continue;
            boolean overlaps = false;
            var ranges = RANGE.matcher(source);
            while (ranges.find()) {
                if (ranges.start() < at + to && ranges.end() > at + from) { overlaps = true; break; }
            }
            if (!overlaps) return true;
        }
        return false;
    }
}
