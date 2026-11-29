package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventDocumentService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventDocumentDetailResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventDocumentResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/documents")
@RequiredArgsConstructor
public class EventDocumentController {

    private final EventDocumentService documentService;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<EventDocumentResponse>>> list(@PathVariable String eventId) {
        List<EventDocumentResponse> documents = documentService.listByEvent(eventId)
            .stream().map(EventDocumentResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(documents));
    }

    @GetMapping("/{documentId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<EventDocumentDetailResponse>> getById(
        @PathVariable String eventId,
        @PathVariable UUID documentId
    ) {
        EventDocumentDetailResponse response =
            EventDocumentDetailResponse.from(documentService.getById(eventId, documentId));
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{documentId}/content")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<byte[]> content(
        @PathVariable String eventId,
        @PathVariable UUID documentId
    ) {
        EventDocumentService.StoredContent stored = documentService.getContent(eventId, documentId);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentDisposition(
            ContentDisposition.inline().filename(stored.document().getFilename()).build());
        return ResponseEntity.ok()
            .headers(headers)
            .contentType(MediaType.parseMediaType(stored.document().getContentType()))
            .body(stored.content());
    }
}
