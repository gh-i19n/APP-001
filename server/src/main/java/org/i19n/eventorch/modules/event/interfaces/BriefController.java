package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.application.extraction.BriefIngestionService;
import org.i19n.eventorch.modules.event.domain.planning.BriefDocument;
import org.i19n.eventorch.modules.event.infrastructure.repository.BriefDocumentRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefFileExtractionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefIngestionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefSubmitRequest;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class BriefController {

    private final BriefIngestionService ingestionService;
    private final BriefFileExtractionService fileExtractionService;
    private final BriefDocumentRepository documentRepository;
    private final TenantContext tenantContext;

    @PostMapping("/api/v1/events/{eventId}/briefs")
    public ResponseEntity<ApiResponse<BriefIngestionResponse>> submitBrief(
        @PathVariable UUID eventId,
        @Valid @RequestBody BriefSubmitRequest request
    ) {
        BriefIngestionService.BriefIngestionResult result = ingestionService.ingest(
            eventId,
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
        @PathVariable UUID eventId
    ) {
        List<BriefDocument> documents =
            documentRepository.findByEventIdOrderByVersionNumberDesc(eventId);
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
