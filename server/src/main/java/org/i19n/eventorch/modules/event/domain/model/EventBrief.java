package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Embeddable
@Getter
@NoArgsConstructor
public class EventBrief {

    @Column(name = "brief_raw_text", columnDefinition = "TEXT")
    private String rawText;

    public static EventBrief empty() {
        return new EventBrief(null);
    }

    public static EventBrief fromRawText(String rawText) {
        return new EventBrief(normalize(rawText));
    }

    public boolean hasRawText() {
        return rawText != null && !rawText.isBlank();
    }

    private EventBrief(String rawText) {
        this.rawText = rawText;
    }

    private static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
