package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.application.extraction.BriefIngestionService;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefFileExtractionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefIngestionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefSubmitRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class BriefController {

    private final BriefIngestionService ingestionService;
    private final BriefFileExtractionService fileExtractionService;
    private final BriefDocumentRepository documentRepository;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @PostMapping("/api/v1/events/{eventId}/briefs")
    public ResponseEntity<ApiResponse<BriefIngestionResponse>> submitBrief(
        @PathVariable String eventId,
        @Valid @RequestBody BriefSubmitRequest request
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        BriefIngestionService.BriefIngestionResult result = ingestionService.ingest(
            event.getId(),
            tenantContext.getOrganizationId(),
            tenantContext.getUserId(),
            request.rawText(),
            request.source()
        );
        return ResponseEntity.ok(ApiResponse.success(
            new BriefIngestionResponse(result.planId(), result.documentId(), result.versionNumber())
        ));
    }

    @GetMapping("/api/v1/events/{eventId}/briefs")
    public ResponseEntity<ApiResponse<List<BriefDocument>>> listBriefs(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        List<BriefDocument> documents =
            documentRepository.findByEventIdOrderByVersionNumberDesc(event.getId());
        return ResponseEntity.ok(ApiResponse.success(documents));
    }

    @PostMapping("/api/v1/planning/briefs/extract-file")
    public ResponseEntity<ApiResponse<BriefFileExtractionResponse>> extractFile(
        @RequestParam("file") MultipartFile file
    ) {
        BriefFileExtractionService.ExtractedFile extracted = fileExtractionService.extract(file);
        return ResponseEntity.ok(ApiResponse.success(
            new BriefFileExtractionResponse(extracted.filename(), extracted.extension(), extracted.text())
        ));
    }
}
