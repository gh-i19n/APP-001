package org.i19n.eventorch.modules.event.intake.application.extraction;

import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.hslf.usermodel.HSLFSlideShow;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.extractor.WordExtractor;
import org.apache.poi.sl.extractor.SlideShowExtractor;
import org.apache.poi.xslf.usermodel.XMLSlideShow;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Slf4j
public class BriefFileExtractionService {

    private static final Set<String> SUPPORTED_EXTENSIONS = Set.of("txt", "doc", "docx", "ppt", "pptx", "pdf");
    private static final long MAX_FILE_SIZE_BYTES = 50L * 1024L * 1024L;

    public ExtractedFile extract(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new UnsupportedBriefFileException("Uploaded file is empty.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new UnsupportedBriefFileException(
                "File exceeds the 50MB limit.");
        }

        try { return extract(file.getOriginalFilename(), file.getBytes()); }
        catch (IOException e) { throw new UnsupportedBriefFileException("Could not read the uploaded file."); }
    }

    public ExtractedFile extract(String originalName, byte[] bytes) {
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_FILE_SIZE_BYTES)
            throw new UnsupportedBriefFileException("Choose a nonempty file smaller than 50 MB.");
        String extension = extension(originalName);
        if (!SUPPORTED_EXTENSIONS.contains(extension)) {
            throw new UnsupportedBriefFileException(
                "Only .txt, .doc, .docx, .ppt, .pptx, and .pdf files are supported.");
        }

        try (InputStream stream = new java.io.ByteArrayInputStream(bytes)) {
            String text = switch (extension) {
                case "txt" -> StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(stream.readAllBytes())).toString();
                case "docx" -> extractDocx(stream);
                case "doc" -> extractDoc(stream);
                case "pptx" -> extractPptx(stream);
                case "ppt" -> extractPpt(stream);
                case "pdf" -> extractPdf(stream);
                default -> throw new UnsupportedBriefFileException(
                    "Unsupported extension: " + extension);
            };
            String normalized = normalize(text);
            if (normalized.isBlank()) throw new UnsupportedBriefFileException(
                "This document has no readable text. Upload a text-based document or paste the brief.");
            if (normalized.length() > 150000) throw new UnsupportedBriefFileException(
                "This brief is too long. Please provide a document with at most 150,000 characters.");
            return new ExtractedFile(originalName, extension, normalized);
        } catch (IOException e) {
            log.warn("Brief file could not be read: {}", e.getClass().getSimpleName());
            throw new UnsupportedBriefFileException(
                "Could not read the uploaded file.");
        }
    }

    private String extractDocx(InputStream stream) throws IOException {
        try (XWPFDocument document = new XWPFDocument(stream)) {
            List<String> blocks = new ArrayList<>();
            document.getBodyElements().forEach(element -> {
                if (element instanceof XWPFParagraph paragraph) {
                    appendBlock(blocks, paragraph.getText());
                } else if (element instanceof XWPFTable table) {
                    appendTable(blocks, table);
                }
            });
            document.getHeaderList().forEach(header -> appendBlock(blocks, header.getText()));
            document.getFooterList().forEach(footer -> appendBlock(blocks, footer.getText()));
            return String.join("\n", blocks);
        }
    }

    private void appendTable(List<String> blocks, XWPFTable table) {
        table.getRows().forEach(row -> {
            List<String> cells = row.getTableCells().stream()
                .map(cell -> cell.getText().replaceAll("\\s+", " ").trim())
                .filter(cell -> !cell.isBlank())
                .toList();
            if (!cells.isEmpty()) appendBlock(blocks, String.join(" | ", cells));
        });
    }

    private void appendBlock(List<String> blocks, String text) {
        if (text != null && !text.isBlank()) blocks.add(text.trim());
    }

    private String extractDoc(InputStream stream) throws IOException {
        try (HWPFDocument document = new HWPFDocument(stream);
             WordExtractor extractor = new WordExtractor(document)) {
            return extractor.getText();
        }
    }

    private String extractPptx(InputStream stream) throws IOException {
        try (XMLSlideShow ppt = new XMLSlideShow(stream);
             SlideShowExtractor<?, ?> extractor = new SlideShowExtractor<>(ppt)) {
            return extractor.getText();
        }
    }

    private String extractPpt(InputStream stream) throws IOException {
        try (HSLFSlideShow ppt = new HSLFSlideShow(stream);
             SlideShowExtractor<?, ?> extractor = new SlideShowExtractor<>(ppt)) {
            return extractor.getText();
        }
    }

    private String extractPdf(InputStream stream) throws IOException {
        try (PDDocument document = Loader.loadPDF(stream.readAllBytes())) {
            return new PDFTextStripper().getText(document);
        }
    }

    private String normalize(String text) {
        if (text == null) return "";
        return text.replace("\r\n", "\n").replace("\r", "\n").trim();
    }

    private String extension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    public record ExtractedFile(String filename, String extension, String text) {}

    public static class UnsupportedBriefFileException extends RuntimeException {
        public UnsupportedBriefFileException(String message) { super(message); }
    }
}
