package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.*;
import org.i19n.eventorch.modules.event.intake.application.extraction.port.BriefAnalysisPipeline.BriefAnalysisResult;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;
import java.math.BigDecimal;
import java.util.*;

/** One deterministic boundary between provider proposals and saved planning facts. */
@Component
public class BriefFactCompiler {
    public static final String GENERIC_FACT_REVIEW_ASSUMPTION = "Some extracted details need review.";
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final BriefDateNormalizer dates;
    private final BriefTimezoneInference timezoneInference;
    public BriefFactCompiler(BriefDateNormalizer dates, BriefTimezoneInference timezoneInference) {
        this.dates = dates;
        this.timezoneInference = timezoneInference;
    }
    public static final Map<String, String> PATHS = Map.ofEntries(
        Map.entry("name", "eventIdentity.eventName"),
        Map.entry("corporateClient", "eventIdentity.hostOrganisation"),
        Map.entry("description", "objectives.primaryObjective"),
        Map.entry("timezone", "eventIdentity.timezone"),
        Map.entry("attendeeCount", "audience.onsitePlanningCount"),
        Map.entry("planningBudget", "budget.total"), Map.entry("planningCurrency", "budget.currency"),
        Map.entry("venueName", "venueAndSpaces.venueName"), Map.entry("venueAddress", "venueAndSpaces.venueAddress"));

    public BriefAnalysisResult compile(BriefAnalysisResult result, String source) {
        if (result == null || result.classification() == null)
            throw failure("Analysis returned no usable brief.");
        if (!result.classification().isCorporateEvent())
            throw new BriefAnalysisFailure("UNSUPPORTED", "This brief does not describe a supported corporate event.", false);
        CorporateEventNormalization candidate = result.normalization() == null
            ? CorporateEventNormalization.empty() : result.normalization();
        ObjectNode root = mapper.valueToTree(candidate);
        // Critical facts are promoted only from explicit, source-backed extraction, never from
        // a second model's independent guess. Other narrative sections remain reviewable proposals.
        PATHS.values().forEach(path -> set(root, path, null));
        set(root, "eventIdentity.dates", mapper.createArrayNode());
        List<BriefExtractionResult.ExtractedField> accepted = new ArrayList<>();
        Map<String, Object> values = new LinkedHashMap<>();
        List<CorporateEventNormalization.ContradictionItem> conflicts = new ArrayList<>();
        Set<String> disputed = new HashSet<>();
        Map<String, BriefExtractionResult.ExtractedField> evidence = new HashMap<>();
        String normalizedSource = evidenceText(source);
        for (var field : result.extractedFields() == null ? List.<BriefExtractionResult.ExtractedField>of() : result.extractedFields()) {
            if (field == null || field.fieldPath() == null) continue;
            String path = PATHS.getOrDefault(field.fieldPath(), field.fieldPath());
            if (!PATHS.containsValue(path) && !Set.of("eventIdentity.dates", "startDate", "endDate").contains(path)) continue;
            if (field.status() != ExtractionStatus.EXPLICIT || field.isInferred()) continue;
            if (field.value() == null) continue;
            if (field.sourceText() == null || evidenceText(field.sourceText()).isBlank()
                    || !normalizedSource.contains(evidenceText(field.sourceText()))) {
                continue;
            }
            Object value = canonical(path, field.value());
            if (value == null || !supportedByQuote(path, value, field.sourceText(), source)) {
                continue;
            }
            if (path.equals("startDate") || path.equals("endDate")) path = "eventIdentity.dates";
            if (path.equals("eventIdentity.dates")) {
                @SuppressWarnings("unchecked") List<String> more = (List<String>) value;
                @SuppressWarnings("unchecked") List<String> prior = (List<String>) values.getOrDefault(path, List.of());
                value = java.util.stream.Stream.concat(prior.stream(), more.stream()).distinct().sorted().toList();
            } else if (values.containsKey(path) && !values.get(path).equals(value)) {
                conflicts.add(new CorporateEventNormalization.ContradictionItem(path,
                    values.get(path).toString(), path, value.toString(), "Choose the value stated by the correct source."));
                disputed.add(path);
                continue;
            }
            values.put(path, value);
            evidence.put(path, field);

        }
        // Normalization may report a second explicit value omitted by extraction. Keep
        // only contradictions whose two values can both be traced to the saved source.
        for (var conflict : candidate.contradictions()==null?List.<CorporateEventNormalization.ContradictionItem>of():candidate.contradictions()) {
            if(conflict.field1()==null || conflict.value1()==null || conflict.value2()==null) continue;
            String path=PATHS.getOrDefault(conflict.field1(),conflict.field1());
            if(!PATHS.containsValue(path)) continue;
            Object first=canonical(path,conflict.value1()),second=canonical(path,conflict.value2());
            if(first==null || second==null || first.equals(second)
                || !supportedByQuote(path,first,source,source) || !supportedByQuote(path,second,source,source)) {
                continue;
            }
            if(disputed.add(path)) conflicts.add(new CorporateEventNormalization.ContradictionItem(path,first.toString(),path,second.toString(),""));
        }
        disputed.forEach(values::remove);

        String inferredTimezone = inferTimezoneFromCountry(candidate, source, values);
        if (inferredTimezone != null) {
            values.put("eventIdentity.timezone", inferredTimezone);
            String country = candidate.venueAndSpaces().country().strip();
            evidence.put("eventIdentity.timezone", BriefExtractionResult.ExtractedField.inferredField(
                "eventIdentity.timezone", inferredTimezone, null, "Venue location", country,
                true, null));
        }
        if (values.isEmpty() && conflicts.isEmpty()) throw failure("No reliable event details were extracted. Your source is saved; retry or provide a clearer document.");
        values.forEach((path, value) -> {
            set(root, path, mapper.valueToTree(value));
            var field = evidence.get(path);
            if (field != null && field.isInferred()) {
                accepted.add(field);
                return;
            }
            if (path.equals("eventIdentity.dates")) {
                @SuppressWarnings("unchecked") var list = (List<String>) value;
                accepted.add(BriefExtractionResult.ExtractedField.explicitField("startDate", list.getFirst(), field.confidence(), field.sourceSection(), field.sourceText()));
                if (list.size() > 1) accepted.add(BriefExtractionResult.ExtractedField.explicitField("endDate", list.getLast(), field.confidence(), field.sourceSection(), field.sourceText()));
            } else {
                accepted.add(BriefExtractionResult.ExtractedField.explicitField(path,
                    value instanceof BigDecimal money ? money.toPlainString() : value.toString(),
                    field.confidence(), field.sourceSection(), field.sourceText()));
            }
        });
        List<CorporateEventNormalization.ContradictionItem> publishedConflicts=new ArrayList<>();
        for (var conflict : conflicts) {
            String question="This brief gives both \""+conflict.value1()+"\" and \""+conflict.value2()+"\" for "+conflict.field1()+". Which value should be used?";
            accepted.add(BriefExtractionResult.ExtractedField.conflictingField(conflict.field1(), null,
                "Conflicting values in this brief", conflict.value1() + " / " + conflict.value2(), question));
            publishedConflicts.add(new CorporateEventNormalization.ContradictionItem(conflict.field1(),conflict.value1(),conflict.field2(),conflict.value2(),question));
        }
        // Breakdown is a narrative proposal. Do not let the record constructor invent a
        // canonical attendee total from unvalidated counts on a separate model response.
        if (!values.containsKey("audience.onsitePlanningCount")) set(root, "audience.breakdown", mapper.createArrayNode());
        root.set("clarificationQuestions", mapper.createArrayNode()); // Missing fields are facts, not team questions.
        root.set("contradictions", mapper.valueToTree(publishedConflicts));
        List<CorporateEventNormalization.AssumptionItem> assumptions = new ArrayList<>(
            result.assumptions() == null ? List.of() : result.assumptions());
        assumptions.removeIf(item -> item != null
            && GENERIC_FACT_REVIEW_ASSUMPTION.equals(item.assumption()));
        String sourceEvidence = evidenceText(source);
        String explicitVenue = candidate.venueAndSpaces() == null
            ? null : candidate.venueAndSpaces().venueName();
        if (explicitVenue != null && !explicitVenue.isBlank()
                && sourceEvidence.contains(evidenceText(explicitVenue))) {
            assumptions.removeIf(item -> item != null
                && ("venueAndSpaces.venueName".equals(item.fieldPath())
                    || "venueAndSpaces.confirmed".equals(item.fieldPath())
                    || (item.assumption() != null
                        && item.assumption().toLowerCase(Locale.ROOT).contains("venue")
                        && item.basis() != null
                        && item.basis().toLowerCase(Locale.ROOT).contains("explicitly named"))));
        }
        if (inferredTimezone != null) {
            assumptions.add(new CorporateEventNormalization.AssumptionItem(
                "Timezone inferred from the venue country.",
                "The brief names " + candidate.venueAndSpaces().country().strip()
                    + " as the venue country. Its single timezone is " + inferredTimezone
                    + ". Confirm this matches the venue.",
                true, "eventIdentity.timezone",
                "\"" + inferredTimezone.replace("\\", "\\\\").replace("\"", "\\\"") + "\""));
        }
        root.set("assumptions", mapper.valueToTree(assumptions));
        CorporateEventNormalization normalized = mapper.treeToValue(root, CorporateEventNormalization.class);
        return new BriefAnalysisResult(result.classification(), normalized,
            assumptions, List.of(), accepted);
    }

    private String inferTimezoneFromCountry(
            CorporateEventNormalization candidate,
            String source,
            Map<String, Object> acceptedValues) {
        if (acceptedValues.containsKey("eventIdentity.timezone")
                || acceptedValues.isEmpty()
                || candidate.venueAndSpaces() == null
                || candidate.venueAndSpaces().country() == null) return null;

        String country = candidate.venueAndSpaces().country().strip();
        if (country.isBlank() || !evidenceText(source).contains(evidenceText(country))) return null;

        String venueAddress = candidate.venueAndSpaces().venueAddress();
        String city = candidate.venueAndSpaces().city();
        boolean countryBelongsToVenue = venueAddress != null
                && !venueAddress.isBlank()
                && evidenceText(source).contains(evidenceText(venueAddress))
                && evidenceText(source).indexOf(evidenceText(venueAddress))
                    <= evidenceText(source).lastIndexOf(evidenceText(country));
        countryBelongsToVenue |= city != null
                && evidenceText(source).contains(evidenceText(city))
                && evidenceText(source).indexOf(evidenceText(city))
                    <= evidenceText(source).lastIndexOf(evidenceText(country));
        if (!countryBelongsToVenue) return null;

        return timezoneInference.inferUniqueCountryZone(country).orElse(null);
    }

    private Object canonical(String path, String raw) {
        String value = raw.strip();
        if (value.isBlank()) return null;
        if (path.equals("budget.total")) return BriefMoney.parse(value);
        if (path.equals("budget.currency")) {
            try { return Currency.getInstance(value.toUpperCase(Locale.ROOT)).getCurrencyCode(); }
            catch (IllegalArgumentException e) { return null; }
        }
        if (path.equals("audience.onsitePlanningCount")) {
            if (!value.matches("[0-9]+|[0-9]{1,3}(,[0-9]{3})+")) return null;
            try { int count = Integer.parseInt(value.replace(",", "")); return count > 0 ? count : null; }
            catch (NumberFormatException e) { return null; }
        }
        if (Set.of("eventIdentity.dates", "startDate", "endDate").contains(path)) {
            var parsed = dates.extractDates(value).stream().map(Object::toString).distinct().sorted().toList();
            return parsed.isEmpty() ? null : parsed;
        }
        if (path.equals("eventIdentity.timezone")) {
            try { return java.time.ZoneId.of(value).getId(); } catch (RuntimeException e) { return null; }
        }
        return value;
    }
    private boolean supportedByQuote(String path, Object value, String quote, String source) {
        if (Set.of("eventIdentity.dates","startDate","endDate").contains(path)) {
            var quotedDates=dates.extractDates(quote).stream().map(Object::toString).toList();
            return quotedDates.containsAll((List<?>)value);
        }
        if (path.equals("budget.total") || path.equals("audience.onsitePlanningCount")) {
            var numbers=java.util.regex.Pattern.compile("(?i)(?<![0-9.,])(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]+)?(?:e[+-]?[0-9]+)?(?:\\s*(?:thousand|million|billion|bn|k|m))?(?![a-z0-9.,])").matcher(quote);
            BigDecimal target=value instanceof BigDecimal amount?amount:new BigDecimal(value.toString());
            while(numbers.find()) { BigDecimal found=BriefMoney.parse(numbers.group()); if(found!=null && target.compareTo(found)==0) return true; }
            return false;
        }
        // Names can preserve casing; descriptions are editorial summaries backed by an exact quote.
        if(path.equals("objectives.primaryObjective")) return true;
        if(path.equals("budget.currency")) {
            String code=value.toString();
            String quoteUpper = quote.toUpperCase(Locale.ROOT);
            if (quoteUpper.matches("(?s).*\\b" + code + "\\b.*")) return true;
            String allEvidence = evidenceText(quote + " " + source);
            return switch (code) {
                case "NGN" -> quote.contains("₦") || allEvidence.matches("(?s).*\\b(nigerian naira|naira)\\b.*");
                case "GBP" -> quote.contains("£") || allEvidence.matches("(?s).*\\b(pound sterling|british pound|sterling)\\b.*");
                case "EUR" -> quote.contains("€") || allEvidence.matches("(?s).*\\beuros?\\b.*");
                case "CNY" -> allEvidence.matches("(?s).*\\b(rmb|renminbi|yuan)\\b.*");
                case "JPY" -> allEvidence.matches("(?s).*\\b(japanese yen|yen)\\b.*");
                case "USD" -> allEvidence.matches("(?s).*\\b(us dollar|u\\.s\\. dollar|united states dollar|american dollar)s?\\b.*");
                case "CAD" -> allEvidence.matches("(?s).*\\b(canadian dollar)s?\\b.*");
                case "AUD" -> allEvidence.matches("(?s).*\\b(australian dollar)s?\\b.*");
                case "NZD" -> allEvidence.matches("(?s).*\\b(new zealand dollar)s?\\b.*");
                case "SGD" -> allEvidence.matches("(?s).*\\b(singapore dollar)s?\\b.*");
                case "INR" -> quote.contains("₹") || allEvidence.matches("(?s).*\\b(indian rupee|rupees?)\\b.*");
                default -> false;
            };
        }
        return evidenceText(quote).contains(evidenceText(value.toString()));
    }

    private static String evidenceText(String text) {
        return text == null ? "" : text.replace('’', '\'').replace('–', '-').replace('—', '-')
            .replace('|', ' ').replaceAll("\\s+", " ").strip().toLowerCase(Locale.ROOT);
    }
    public static void set(ObjectNode root, String path, tools.jackson.databind.JsonNode value) {
        String[] parts = path.split("\\.");
        ObjectNode section = root.get(parts[0]) instanceof ObjectNode o ? o : root.putObject(parts[0]);
        if (value == null) section.putNull(parts[1]); else section.set(parts[1], value);
    }
    public static boolean reviewable(CorporateEventNormalization n) {
        if (n == null) return false;
        return n.eventIdentity() != null && n.eventIdentity().eventName() != null && !n.eventIdentity().eventName().isBlank()
            || n.objectives() != null && n.objectives().primaryObjective() != null && !n.objectives().primaryObjective().isBlank()
            || n.budget() != null && n.budget().total() != null
            || n.venueAndSpaces() != null && n.venueAndSpaces().venueName() != null
            || n.eventIdentity() != null && n.eventIdentity().dates() != null && !n.eventIdentity().dates().isEmpty()
            || n.audience() != null && n.audience().onsitePlanningCount() != null
            || n.contradictions() != null && !n.contradictions().isEmpty();
    }
    private static BriefAnalysisFailure failure(String message) { return new BriefAnalysisFailure("INVALID_RESULT", message, true); }
}
