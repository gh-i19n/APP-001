package org.i19n.eventorch.modules.event.intake.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.ConceptBaselineService;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefIngestionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefDocumentResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefFileExtractionResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefIngestionResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;

@RequestMapping("/api/v1")
@RestController
@RequiredArgsConstructor
public class BriefController {

    private final BriefIngestionService ingestionService;
    private final BriefFileExtractionService fileExtractionService;
    private final EventService eventService;
    private final ConceptBaselineService conceptBaselineService;
    private final TenantContext tenantContext;

    @PostMapping("/events/{eventId}/briefs")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BriefIngestionResponse>> submitBrief(
            @PathVariable String eventId,
            @RequestParam("rawText") String rawText,
            @RequestParam(value = "source", defaultValue = "PASTED") String source,
            @RequestParam(value = "file", required = false) MultipartFile file) {
        if (rawText == null || rawText.isBlank()) {
            throw new IllegalArgumentException("Brief text is required");
        }
        Event event = eventService.findEventByIdOrSlug(eventId);
        conceptBaselineService.requireEditableEvent(event.getId());
        BriefIngestionService.UploadedFile uploadedFile = file == null || file.isEmpty()
                ? null
                : toUploadedFile(file);
        BriefIngestionService.BriefIngestionResult result = ingestionService.ingest(
                event.getId(), tenantContext.getOrganizationId(), tenantContext.getUserId(),
                rawText, source, uploadedFile);
        return ResponseEntity.ok(ApiResponse.success(
                new BriefIngestionResponse(
                        result.planId(),
                        result.documentId(),
                        result.fileDocumentId(),
                        result.versionNumber(),
                        result.eventName(),
                        result.eventSlug())));
    }

    private BriefIngestionService.UploadedFile toUploadedFile(MultipartFile file) {
        try {
            String contentType = file.getContentType() != null
                    ? file.getContentType()
                    : "application/octet-stream";
            return new BriefIngestionService.UploadedFile(
                    file.getOriginalFilename(), contentType, file.getBytes());
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to read uploaded file", e);
        }
    }

    @GetMapping("/events/{eventId}/briefs")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<BriefDocumentResponse>>> listBriefs(@PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        List<BriefDocumentResponse> versions = ingestionService.listBriefDocuments(event.getId())
                .stream().map(BriefDocumentResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(versions));
    }

    @PostMapping("/planning/briefs/extract-file")
    public ResponseEntity<ApiResponse<BriefFileExtractionResponse>> extractFile(
            @RequestParam("file") MultipartFile file) {
        BriefFileExtractionService.ExtractedFile extracted = fileExtractionService.extract(file);
        return ResponseEntity.ok(ApiResponse.success(
                new BriefFileExtractionResponse(extracted.filename(), extracted.extension(), extracted.text())));
    }
}
