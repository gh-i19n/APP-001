package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.extraction.BriefExtractionService;
import org.i19n.eventorch.modules.event.application.extraction.BriefFileExtractionService;
import org.i19n.eventorch.modules.event.application.extraction.CorporateEventNormalizationService;
import org.i19n.eventorch.modules.event.application.extraction.EventClassificationService;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.interfaces.dto.*;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/briefs")
@RequiredArgsConstructor
public class PlanningBriefController {

    private final BriefExtractionService extractionService;
    private final BriefFileExtractionService fileExtractionService;
    private final EventClassificationService classificationService;
    private final CorporateEventNormalizationService normalizationService;
    private final TenantContext tenantContext;

    @Operation(summary = "Extract plain text from an uploaded brief file (.txt, .doc, .docx)")
    @PostMapping(value = "/extract-file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<BriefFileExtractionResponse>> extractFile(
        @RequestParam("file") MultipartFile file
    ) {
        BriefFileExtractionService.ExtractedFile extracted = fileExtractionService.extract(file);
        return ResponseEntity.ok(ApiResponse.success(
            new BriefFileExtractionResponse(
                extracted.filename(),
                extracted.extension(),
                extracted.text()
            )));
    }

    @Operation(summary = "Create a planning brief from pasted text")
    @PostMapping
    public ResponseEntity<ApiResponse<BriefResponse>> createBrief(
        @Valid @RequestBody CreateBriefRequest request
    ) {
        UUID userId = tenantContext.getUserId();
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        PlanningBrief brief = extractionService.createBrief(
            tenantContext.getOrganizationId(),
            userId,
            request.rawText(),
            request.sourceType(),
            request.eventId()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(BriefResponse.from(brief)));
    }

    @Operation(summary = "Run AI extraction on the brief")
    @PostMapping("/{briefId}/extract")
    public ResponseEntity<ApiResponse<ExtractionResponse>> runExtraction(
        @PathVariable UUID briefId
    ) {
        var result = extractionService.runExtraction(briefId);
        var data = extractionService.getExtractionData(briefId);
        return ResponseEntity.ok(ApiResponse.success(
            toExtractionResponse(result.getStatus(), data)));
    }

    @Operation(summary = "Get extracted structured data")
    @GetMapping("/{briefId}/extraction")
    public ResponseEntity<ApiResponse<ExtractionResponse>> getExtraction(
        @PathVariable UUID briefId
    ) {
        var data = extractionService.getExtractionData(briefId);
        return ResponseEntity.ok(ApiResponse.success(toExtractionResponse(null, data)));
    }

    @Operation(summary = "Classify corporate event category and subtype")
    @PostMapping("/{briefId}/classify")
    public ResponseEntity<ApiResponse<ClassificationResponse>> classify(
        @PathVariable UUID briefId
    ) {
        CorporateEventClassification result = classificationService.classifyBrief(briefId);
        var plan = classificationService.getPlan(briefId);
        UUID planId = plan != null ? plan.getId() : null;
        return ResponseEntity.ok(ApiResponse.success(
            planId != null ? ClassificationResponse.from(result, planId) : ClassificationResponse.from(result)));
    }

    @Operation(summary = "Normalize extracted information into Corporate Event Planning Schema")
    @PostMapping("/{briefId}/normalize")
    public ResponseEntity<ApiResponse<CorporateEventNormalization>> normalize(
        @PathVariable UUID briefId
    ) {
        CorporateEventNormalization result = normalizationService.normalizeBrief(briefId);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @GetMapping("/{briefId}/normalization")
    public ResponseEntity<ApiResponse<CorporateEventNormalization>> getNormalization(
        @PathVariable UUID briefId
    ) {
        var plan = classificationService.getPlan(briefId);
        if (plan == null) {
            return ResponseEntity.notFound().build();
        }
        CorporateEventNormalization result = normalizationService.getNormalization(plan.getId());
        return ResponseEntity.ok(ApiResponse.success(result != null
            ? result : CorporateEventNormalization.empty()));
    }

    @GetMapping("/{briefId}/missing-fields")
    public ResponseEntity<ApiResponse<List<MissingField>>> getMissingFields(
        @PathVariable UUID briefId
    ) {
        var plan = classificationService.getPlan(briefId);
        if (plan == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(ApiResponse.success(
            normalizationService.getMissingFields(plan.getId())));
    }

    private ExtractionResponse toExtractionResponse(
        EventPlanStatus status,
        BriefExtractionResult data
    ) {
        if (data == null) {
            return new ExtractionResponse(status, null, List.of());
        }
        List<ExtractionResponse.ExtractedFieldDto> fields = data.fields().stream()
            .map(f -> new ExtractionResponse.ExtractedFieldDto(
                f.fieldPath(), f.value(), f.confidence(),
                f.sourceSection(), f.sourceText(),
                f.isInferred(), f.needsHumanReview(),
                f.phaseRequirement(), f.question()
            ))
            .toList();
        return new ExtractionResponse(status, data.overallConfidence(), fields);
    }
}
