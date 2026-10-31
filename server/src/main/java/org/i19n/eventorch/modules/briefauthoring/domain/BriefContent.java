package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.*;

public record BriefContent(String schemaVersion, List<Field> fields) {
    public enum Disposition { PROVIDED, PROPOSED, ADOPTED, UNKNOWN, NOT_APPLICABLE }
    public enum Origin { USER_INPUT, USER_EDIT, AI_SUGGESTION, TEMPLATE }
    public record Field(String key, String value, Disposition disposition, Origin origin, String evidence) {
        public boolean usable() {
            return value != null && !value.isBlank() && (disposition == Disposition.PROVIDED || disposition == Disposition.ADOPTED);
        }
    }
    public BriefContent { fields = List.copyOf(fields); }
    public Optional<Field> field(BriefField key) { return fields.stream().filter(f -> f.key().equals(key.key)).findFirst(); }
    public String supplied(BriefField key) { return field(key).filter(Field::usable).map(Field::value).orElse(null); }
    public String title() { return field(BriefField.EVENT_NAME).map(Field::value).filter(v -> v != null && !v.isBlank()).orElse("Draft event brief"); }
    public static BriefContent blank(String intent) {
        return new BriefContent("event-brief-v1", Arrays.stream(BriefField.values()).map(key ->
            key == BriefField.PURPOSE && intent.length() <= 2000
                ? new Field(key.key, intent, Disposition.PROVIDED, Origin.USER_INPUT, intent)
                : new Field(key.key, null, Disposition.UNKNOWN, Origin.TEMPLATE, null)).toList());
    }
    public String readable(String intent, int revision) {
        StringBuilder text = new StringBuilder(title()).append("\nDraft event brief · revision ").append(revision)
            .append("\nAI-assisted draft. Author assertions are not client approval.\n");
        for (int chapter = 1; chapter <= 4; chapter++) {
            text.append("\n").append(chapter).append(". ").append(BriefField.chapterTitle(chapter)).append("\n");
            for (BriefField key : BriefField.values()) if (key.chapter == chapter) {
                Field f = field(key).orElseThrow();
                text.append(key.label).append(" [").append(f.disposition()).append("; ").append(f.origin()).append("]: ")
                    .append(f.value() == null ? (f.disposition() == Disposition.NOT_APPLICABLE ? "Not applicable" : "Not decided yet") : f.value()).append("\n");
            }
        }
        return text.append("\nSources, suggestions and open decisions\nOriginal description: ").append(intent)
            .append("\nPROPOSED values are suggestions. UNKNOWN values require a decision. No venue, budget or approval is confirmed by this draft.\n").toString();
    }
}
