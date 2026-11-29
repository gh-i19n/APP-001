package org.i19n.eventorch.modules.event.intake.application.extraction;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Pattern;

/** Parses a single stated amount. Unknown formats stay unknown; prose is never stripped. */
public final class BriefMoney {
    private BriefMoney() {}
    private static final Pattern AMOUNT = Pattern.compile(
        "(?i)^(?:[A-Z]{3}\\s*|[₦£€$¥]\\s*)?([+]?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]+)?(?:e[+-]?[0-9]+)?)\\s*(thousand|million|billion|k|m|bn)?(?:\\s*[A-Z]{3})?$");
    public static BigDecimal parse(String raw) {
        if (raw == null || raw.length() > 100) return null;
        String cleaned = raw.strip();
        var currency = Pattern.compile("(?i)^[A-Z]{3}|(?<=\\s)[A-Z]{3}$").matcher(cleaned);
        while (currency.find()) {
            try { java.util.Currency.getInstance(currency.group().toUpperCase(Locale.ROOT)); }
            catch (IllegalArgumentException e) { return null; }
        }
        var match = AMOUNT.matcher(raw.strip());
        if (!match.matches()) return null;
        try {
            BigDecimal amount = new BigDecimal(match.group(1).replace(",", ""));
            String unit = match.group(2);
            if (unit != null) amount = amount.multiply(switch (unit.toLowerCase(Locale.ROOT)) {
                case "thousand", "k" -> new BigDecimal("1000");
                case "million", "m" -> new BigDecimal("1000000");
                default -> new BigDecimal("1000000000");
            });
            if (amount.signum() < 0 || amount.compareTo(new BigDecimal("999999999999999")) > 0
                    || amount.stripTrailingZeros().scale() > 4) return null;
            return amount.stripTrailingZeros();
        } catch (ArithmeticException | NumberFormatException e) { return null; }
    }
}
