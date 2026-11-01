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
    List<Section> sections
) {
    public record Section(String title, List<Item> items) {}

    /**
     * label+text renders as a field row; text alone as a paragraph;
     * bullets as a list under an optional label.
     */
    public record Item(String label, String text, List<String> bullets) {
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
