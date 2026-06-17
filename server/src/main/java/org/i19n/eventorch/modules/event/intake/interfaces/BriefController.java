package org.i19n.eventorch.modules.event.intake.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefIngestionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefFileExtractionResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefIngestionResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefSubmitRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class BriefController {

    private final BriefIngestionService ingestionService;
    private final BriefFileExtractionService fileExtractionService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @PostMapping("/api/v1/events/{eventId}/briefs")
    public ResponseEntity<ApiResponse<BriefIngestionResponse>> submitBrief(
        @PathVariable String eventId,
        @Valid @RequestBody BriefSubmitRequest request
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        BriefIngestionService.BriefIngestionResult result = ingestionService.ingest(
            event.getId(), tenantContext.getOrganizationId(), tenantContext.getUserId(),
            request.rawText(), request.source());
        return ResponseEntity.ok(ApiResponse.success(
            new BriefIngestionResponse(
                result.planId(),
                result.documentId(),
                result.versionNumber(),
                result.eventName(),
                result.eventSlug()
            )));
    }

    @GetMapping("/api/v1/events/{eventId}/briefs")
    public ResponseEntity<ApiResponse<List<BriefDocument>>> listBriefs(@PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return ResponseEntity.ok(ApiResponse.success(ingestionService.listBriefDocuments(event.getId())));
    }

    @PostMapping("/api/v1/planning/briefs/extract-file")
    public ResponseEntity<ApiResponse<BriefFileExtractionResponse>> extractFile(@RequestParam("file") MultipartFile file) {
        BriefFileExtractionService.ExtractedFile extracted = fileExtractionService.extract(file);
        return ResponseEntity.ok(ApiResponse.success(
            new BriefFileExtractionResponse(extracted.filename(), extracted.extension(), extracted.text())));
    }
}
