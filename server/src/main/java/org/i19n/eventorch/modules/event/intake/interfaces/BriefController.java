package org.i19n.eventorch.modules.event.intake.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.BriefAttemptService;
import org.i19n.eventorch.modules.event.intake.application.BriefReplacementService;
import java.util.UUID;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.intake.application.extraction.BriefIngestionService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefDocumentResponse;
import org.i19n.eventorch.shared.ApiResponse;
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
    private final EventService eventService;
    private final BriefReplacementService replacements;
    private final BriefAttemptService attempts;

    @PostMapping("/events/{eventId}/briefs")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BriefAttemptService.Status>> submitBrief(
            @PathVariable String eventId,
            @RequestHeader("Idempotency-Key") UUID key,
            @RequestParam(value = "rawText", required = false) String rawText,
            @RequestParam(value = "file", required = false) MultipartFile file) {
        return ResponseEntity.accepted().body(ApiResponse.success(attempts.submit(eventId, key, rawText,
            file == null ? null : toUploadedFile(file))));
    }

    @GetMapping("/events/{eventId}/brief-attempts/latest")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<BriefAttemptService.Status>> latest(
            @PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(attempts.latest(eventId)));
    }

    @PostMapping("/events/{eventId}/briefs/{documentId}/retry")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BriefAttemptService.Status>> retry(
            @PathVariable String eventId, @PathVariable UUID documentId,
            @RequestHeader("Idempotency-Key") UUID key) {
        return ResponseEntity.accepted().body(ApiResponse.success(attempts.retry(eventId, documentId, key)));
    }

    @GetMapping("/events/{eventId}/brief-changes")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<BriefReplacementService.ChangeView>>> changes(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(replacements.list(eventId)));
    }
    public record ChangeDecision(boolean useUpdated) {}
    @PostMapping("/events/{eventId}/brief-changes/{changeId}/decision")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<String>> decide(@PathVariable String eventId, @PathVariable UUID changeId, @RequestBody ChangeDecision decision) {
        replacements.decide(eventId,changeId,decision.useUpdated());
        return ResponseEntity.ok(ApiResponse.success("Decision saved"));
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

}
