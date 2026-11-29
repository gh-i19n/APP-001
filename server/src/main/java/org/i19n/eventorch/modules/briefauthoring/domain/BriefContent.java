package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.*;

public record BriefContent(String schemaVersion, List<Field> fields) {
    public static final String CURRENT_SCHEMA = "event-brief-v2";
    private static final Set<String> V1_KEYS = Set.of("eventName", "eventKind", "host", "purpose", "success", "timing",
        "startDate", "endDate", "timezone", "audience", "attendance", "onsiteCount", "onlineCount", "experience",
        "stakeholders", "programme", "inclusions", "exclusions", "deliverables", "venue", "city", "country",
        "production", "communications", "registration", "budget", "currency", "budgetNotes", "deadlines", "governance",
        "accessibility", "catering", "accommodation", "transport", "sustainability");
    public enum Disposition { PROVIDED, PROPOSED, ADOPTED, UNKNOWN, NOT_APPLICABLE }
    public enum Origin { USER_INPUT, USER_EDIT, AI_SUGGESTION, TEMPLATE }
    public record Field(String key, String value, Disposition disposition, Origin origin, String evidence) {
        public boolean usable() {
            return value != null && !value.isBlank() && (disposition == Disposition.PROVIDED || disposition == Disposition.ADOPTED);
        }
    }
    public BriefContent { fields = List.copyOf(fields); }
    /** A read projection; stored historical JSON and its assertions are never rewritten. */
    public BriefContent upgraded() {
        if (CURRENT_SCHEMA.equals(schemaVersion)) return this;
        if (!"event-brief-v1".equals(schemaVersion)) throw new IllegalArgumentException("Unsupported brief schema.");
        Map<String, Field> legacy = new HashMap<>();
        for (Field field : fields) {
            if (legacy.put(field.key(), field) != null) throw new IllegalArgumentException("Duplicate legacy brief field.");
        }
        if (!legacy.keySet().equals(V1_KEYS)) throw new IllegalArgumentException("Invalid legacy brief format.");
        return new BriefContent(CURRENT_SCHEMA, Arrays.stream(BriefField.values())
            .map(key -> legacy.getOrDefault(key.key, new Field(key.key, null, Disposition.UNKNOWN, Origin.TEMPLATE, null))).toList());
    }
    public Optional<Field> field(BriefField key) { return fields.stream().filter(f -> f.key().equals(key.key)).findFirst(); }
    public String supplied(BriefField key) { return field(key).filter(Field::usable).map(Field::value).orElse(null); }
    public static String cleanTitle(String value) {
        if (value == null) return null;
        String name = value.replaceFirst("(?i)\\s*\\(working title\\)\\s*$", "").strip();
        return name.isBlank() ? null : name;
    }
    /** Remove a legacy presentation suffix without rewriting stored revision history. */
    public BriefContent withCleanTitle() {
        return new BriefContent(schemaVersion, fields.stream().map(field ->
            field.key().equals(BriefField.EVENT_NAME.key)
                ? new Field(field.key(), cleanTitle(field.value()), field.disposition(), field.origin(), field.evidence())
                : field).toList());
    }
    public String title() { return field(BriefField.EVENT_NAME).map(Field::value).map(BriefContent::cleanTitle).orElse("Draft event brief"); }
    public static BriefContent blank(String intent) {
        return new BriefContent(CURRENT_SCHEMA, Arrays.stream(BriefField.values()).map(key ->
            key == BriefField.PURPOSE && intent.length() <= 2000
                ? new Field(key.key, intent, Disposition.PROVIDED, Origin.USER_INPUT, intent)
                : new Field(key.key, null, Disposition.UNKNOWN, Origin.TEMPLATE, null)).toList());
    }
    /** Internal planner-review context only. Reader-facing exports omit provenance labels. */
    public static String sourceLabel(Field field) {
        return switch (field.disposition()) {
            case PROVIDED -> field.origin() == Origin.USER_EDIT ? "Edited by author" : "Supplied by author";
            case PROPOSED -> "AI suggestion for review";
            case ADOPTED -> field.origin() == Origin.AI_SUGGESTION ? "AI suggestion adopted by author" : "Adopted by author";
            case UNKNOWN -> "Decision needed";
            case NOT_APPLICABLE -> "Marked not applicable by author";
        };
    }
}
