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
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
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

        String originalName = file.getOriginalFilename();
        String extension = extension(originalName);
        if (!SUPPORTED_EXTENSIONS.contains(extension)) {
            throw new UnsupportedBriefFileException(
                "Only .txt, .doc, .docx, .ppt, .pptx, and .pdf files are supported.");
        }

        try (InputStream stream = file.getInputStream()) {
            String text = switch (extension) {
                case "txt" -> new String(stream.readAllBytes(), StandardCharsets.UTF_8);
                case "docx" -> extractDocx(stream);
                case "doc" -> extractDoc(stream);
                case "pptx" -> extractPptx(stream);
                case "ppt" -> extractPpt(stream);
                case "pdf" -> extractPdf(stream);
                default -> throw new UnsupportedBriefFileException(
                    "Unsupported extension: " + extension);
            };
            return new ExtractedFile(originalName, extension, normalize(text));
        } catch (IOException e) {
            log.warn("Failed to read uploaded brief file {}: {}", originalName, e.getMessage());
            throw new UnsupportedBriefFileException(
                "Could not read the uploaded file.");
        }
    }

    private String extractDocx(InputStream stream) throws IOException {
        try (XWPFDocument document = new XWPFDocument(stream);
             XWPFWordExtractor extractor = new XWPFWordExtractor(document)) {
            return extractor.getText();
        }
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
