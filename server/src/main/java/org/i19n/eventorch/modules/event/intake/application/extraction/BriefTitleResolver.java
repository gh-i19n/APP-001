package org.i19n.eventorch.modules.event.intake.application.extraction;

import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Optional;

/** Reads the document's cover title, independently of its changeable event facts. */
@Component
public class BriefTitleResolver {

    public Optional<String> fromText(String source) {
        if (source == null || source.isBlank()) return Optional.empty();
        String[] lines = source.split("\\R");
        int inspected = 0;
        for (int i = 0; i < lines.length && inspected < 12; i++) {
            String line = lines[i].strip().replaceAll("\\s+", " ");
            if (line.isEmpty()) continue;
            inspected++;
            if (isCoverLabel(line)) continue;
            if (!isTitle(line)) return Optional.empty();
            if (!line.matches(".*\\b(?:19|20)\\d{2}\\b.*")) {
                String continuation = nextNonblank(lines, i + 1);
                if (continuation != null && continuation.matches("(?iu)^[\\p{L}\\p{N} &'’–-]{2,50}\\b(?:19|20)\\d{2}$")) {
                    line += " " + continuation;
                }
            }
            return Optional.of(line);
        }
        return Optional.empty();
    }

    public String identityKey(String title) {
        if (title == null || title.isBlank()) return "";
        String normalized = Normalizer.normalize(title, Normalizer.Form.NFKC)
            .toLowerCase(Locale.ROOT);
        return normalized.replaceAll("[^\\p{L}\\p{N}]+", " ").strip().replaceAll("\\s+", " ");
    }

    private boolean isCoverLabel(String line) {
        String key = identityKey(line);
        return key.equals("event brief") || key.equals("corporate event brief")
            || key.equals("planning brief") || key.equals("fictional planning scenario")
            || key.equals("confidential") || key.equals("draft")
            || (line.equals(line.toUpperCase(Locale.ROOT)) && !line.contains(" ") && line.length() <= 24);
    }

    private boolean isTitle(String line) {
        if (line.length() < 12 || line.length() > 140 || line.contains("|")
            || line.endsWith(".") || line.endsWith(":")) return false;
        String key = identityKey(line);
        if (key.startsWith("event overview") || key.startsWith("executive summary")
            || key.startsWith("event purpose") || key.startsWith("company ")
            || key.startsWith("planner notes")) return false;
        String[] words = line.split("\\s+");
        if (words.length < 3) return false;
        int namedWords = 0;
        for (String word : words) {
            if (!word.isEmpty() && Character.isUpperCase(word.codePointAt(0))) namedWords++;
        }
        return namedWords >= 2;
    }

    private String nextNonblank(String[] lines, int start) {
        for (int i = start; i < lines.length; i++) {
            if (!lines[i].isBlank()) return lines[i].strip().replaceAll("\\s+", " ");
        }
        return null;
    }
}
