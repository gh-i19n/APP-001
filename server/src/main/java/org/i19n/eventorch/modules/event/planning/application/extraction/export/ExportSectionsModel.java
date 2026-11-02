package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import java.util.List;

/**
 * Renderer-agnostic document: a compact title block followed by titled sections of
 * field rows, paragraphs, and bullet lists. Both renderers consume this with
 * the same primitives they use for the Big Idea blueprint, so every exported
 * document shares one rendering engine.
 */
public record ExportSectionsModel(
    String documentTitle,
    String eventName,
    String eventCode,
    String dates,
    String venue,
    String statusChip,
    List<Section> sections,
    Overview overview
) {
    public ExportSectionsModel(String documentTitle, String eventName, String eventCode, String dates,
                               String venue, String statusChip, List<Section> sections) {
        this(documentTitle, eventName, eventCode, dates, venue, statusChip, sections, null);
    }

    /** Optional opening summary for long stakeholder documents. Callers own its content. */
    public record Overview(String organization, String title, String purpose, List<Fact> facts, String reviewFocus) {}
    public record Fact(String label, String value) {}
    public record Section(String title, List<Item> items) {}

    /** Relative widths are explicit so narrow metadata cannot crowd narrative columns. */
    public record Table(List<String> columns, List<Integer> widths, List<List<String>> rows) {
        public Table {
            int columnCount = columns == null ? 0 : columns.size();
            if (columns == null || columns.isEmpty() || widths == null || widths.size() != columns.size()
                || widths.stream().anyMatch(w -> w == null || w <= 0) || rows == null
                || rows.stream().anyMatch(row -> row == null || row.size() != columnCount))
                throw new IllegalArgumentException("Document table columns, widths and rows must agree.");
            columns = List.copyOf(columns);
            widths = List.copyOf(widths);
            rows = rows.stream().map(List::copyOf).toList();
        }
    }

    /**
     * label+text renders as a field row; text alone as a paragraph;
     * bullets as a list under an optional label.
     */
    public record Item(String label, String text, List<String> bullets, Table table) {
        public Item(String label, String text, List<String> bullets) {
            this(label, text, bullets, null);
        }
        public static Item table(String label, Table table) { return new Item(label, null, null, table); }
        public static Item field(String label, String text) {
            return new Item(label, text, null);
        }

        public static Item paragraph(String text) {
            return new Item(null, text, null);
        }

        public static Item bullets(String label, List<String> bullets) {
            return new Item(label, null, bullets);
        }
    }
}
