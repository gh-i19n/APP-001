package org.i19n.eventorch.modules.event.planning.application.extraction.export;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Shared rendering of section documents; callers own their document's business model. */
@Service
@RequiredArgsConstructor
public class SectionDocumentExportService {
    private final DocxDocumentRenderer docx;
    private final PdfDocumentRenderer pdf;
    public record Document(byte[] bytes, String contentType, String extension) {}
    public Document render(ExportSectionsModel model, String format) {
        DocumentRenderer renderer = switch (format) {
            case "pdf" -> pdf;
            case "docx" -> docx;
            default -> throw new IllegalArgumentException("Choose PDF or DOCX.");
        };
        return new Document(renderer.render(model), renderer.contentType(), renderer.fileExtension());
    }
}
