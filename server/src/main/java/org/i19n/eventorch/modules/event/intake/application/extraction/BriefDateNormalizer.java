package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Canonical subsystem for turning an AI-emitted date fact into real
 * {@link LocalDate}s.
 *
 * <p>
 * Every provider prompt tells the model to always return ISO-8601 (YYYY-MM-DD),
 * but a
 * system prompt is prose, not a contract the model is bound to -- the same
 * lesson the
 * budget-estimate schema enforcement already learned for the chart-of-accounts
 * heading
 * (see {@code BudgetEstimateAi}). Anthropic, OpenAI, and DeepSeek all sometimes
 * ignore the
 * instruction and return a natural-language date instead (e.g. "18 September
 * 2026",
 * "Sep 15-17, 2027"). Before this component existed, every caller in the UOB
 * -&gt; Event
 * Profile projection path had its own private ISO-only regex, so a non-ISO date
 * silently
 * vanished: the raw string still displayed correctly in the Brief Understanding
 * (which
 * stores unvalidated free text), but the strongly-typed
 * {@code Event.startDate}/
 * {@code endDate} never got set, leaving the dashboard's Event Date reading
 * "Not confirmed" even though the brief clearly stated one.
 *
 * <p>
 * This is the single place that tries progressively more lenient parsing
 * strategies
 * before giving up on a date fact, so every caller sees the same result for the
 * same raw
 * text. It never guesses an ambiguous numeric format (e.g. "03/04/2026" could
 * be 3 April
 * or 4 March depending on locale) -- only unambiguous forms are accepted,
 * matching this
 * pipeline's existing "never invent a date" policy: an unparseable value should
 * surface as
 * a missing fact for the planner to confirm, not a silently wrong one.
 */
@Component
public class BriefDateNormalizer {

    /**
     * yyyy-mm-dd, with either '-' or '/' as the separator. Unambiguous: year always
     * leads.
     */
    private static final Pattern ISO_DATE = Pattern.compile("(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})");

    private static final Pattern ORDINAL_SUFFIX = Pattern.compile("(?<=\\d)(st|nd|rd|th)", Pattern.CASE_INSENSITIVE);

    /**
     * "18 September 2026" / "18 Sep 2026" — day leads, so no month/day ambiguity.
     */
    private static final Pattern DAY_MONTH_YEAR = Pattern.compile(
            "\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+([A-Za-z]{3,})\\.?,?\\s+(\\d{4})\\b", Pattern.CASE_INSENSITIVE);

    /**
     * "September 18, 2026" / "Sep 18 2026" — month name leads, so no month/day
     * ambiguity.
     */
    private static final Pattern MONTH_DAY_YEAR = Pattern.compile(
            "\\b([A-Za-z]{3,})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b", Pattern.CASE_INSENSITIVE);

    /** "September 15-17, 2027" — a same-month range sharing one month/year. */
    private static final Pattern MONTH_FIRST_RANGE = Pattern.compile(
            "\\b([A-Za-z]{3,})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|to|–)\\s*"
                    + "(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b",
            Pattern.CASE_INSENSITIVE);

    /** "15-17 September 2027" — the same range, day-first. */
    private static final Pattern DAY_FIRST_RANGE = Pattern.compile(
            "\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|to|–)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s+"
                    + "([A-Za-z]{3,})\\.?,?\\s+(\\d{4})\\b",
            Pattern.CASE_INSENSITIVE);

    private static final List<DateTimeFormatter> DAY_MONTH_YEAR_FORMATS = List.of(
            DateTimeFormatter.ofPattern("d MMMM uuuu", Locale.ENGLISH).withResolverStyle(java.time.format.ResolverStyle.STRICT),
            DateTimeFormatter.ofPattern("d MMM uuuu", Locale.ENGLISH).withResolverStyle(java.time.format.ResolverStyle.STRICT));

    /**
     * Extracts every date this text unambiguously names, earliest first,
     * deduplicated.
     * Returns an empty list rather than guessing when nothing matches.
     */
    public List<LocalDate> extractDates(String rawValue) {
        if (rawValue == null || rawValue.isBlank())
            return List.of();

        TreeSet<LocalDate> found = new TreeSet<>(extractIsoDates(rawValue));
        if (found.isEmpty()) {
            found.addAll(extractRangeDates(rawValue));
        }
        if (found.isEmpty()) {
            found.addAll(extractSingleNaturalLanguageDates(rawValue));
        }
        return List.copyOf(found);
    }

    private List<LocalDate> extractIsoDates(String value) {
        List<LocalDate> dates = new ArrayList<>();
        Matcher matcher = ISO_DATE.matcher(value);
        while (matcher.find()) {
            try {
                dates.add(LocalDate.of(
                        Integer.parseInt(matcher.group(1)),
                        Integer.parseInt(matcher.group(2)),
                        Integer.parseInt(matcher.group(3))));
            } catch (Exception ignored) {
                // Not a real calendar date (e.g. month 13) -- skip rather than guess.
            }
        }
        return dates;
    }

    private List<LocalDate> extractRangeDates(String value) {
        List<LocalDate> dates = new ArrayList<>();
        Matcher monthFirst = MONTH_FIRST_RANGE.matcher(value);
        if (monthFirst.find()) {
            addBound(dates, monthFirst.group(2), monthFirst.group(1), monthFirst.group(4));
            addBound(dates, monthFirst.group(3), monthFirst.group(1), monthFirst.group(4));
            return dates;
        }
        Matcher dayFirst = DAY_FIRST_RANGE.matcher(value);
        if (dayFirst.find()) {
            addBound(dates, dayFirst.group(1), dayFirst.group(3), dayFirst.group(4));
            addBound(dates, dayFirst.group(2), dayFirst.group(3), dayFirst.group(4));
        }
        return dates;
    }

    private void addBound(List<LocalDate> dates, String day, String month, String year) {
        LocalDate date = parseDayMonthYear(day + " " + month + " " + year);
        if (date != null)
            dates.add(date);
    }

    private List<LocalDate> extractSingleNaturalLanguageDates(String value) {
        List<LocalDate> dates = new ArrayList<>();
        Matcher dayFirst = DAY_MONTH_YEAR.matcher(value);
        while (dayFirst.find()) {
            LocalDate date = parseDayMonthYear(dayFirst.group(1) + " " + dayFirst.group(2) + " " + dayFirst.group(3));
            if (date != null)
                dates.add(date);
        }
        if (!dates.isEmpty())
            return dates;

        Matcher monthFirst = MONTH_DAY_YEAR.matcher(value);
        while (monthFirst.find()) {
            LocalDate date = parseDayMonthYear(
                    monthFirst.group(2) + " " + monthFirst.group(1) + " " + monthFirst.group(3));
            if (date != null)
                dates.add(date);
        }
        return dates;
    }

    private LocalDate parseDayMonthYear(String dayMonthYear) {
        String cleaned = ORDINAL_SUFFIX.matcher(dayMonthYear.trim()).replaceAll("").replaceAll("\\s+", " ");
        for (DateTimeFormatter formatter : DAY_MONTH_YEAR_FORMATS) {
            try {
                return LocalDate.parse(cleaned, formatter);
            } catch (DateTimeParseException ignored) {
                // try the next format
            }
        }
        return null;
    }
}
