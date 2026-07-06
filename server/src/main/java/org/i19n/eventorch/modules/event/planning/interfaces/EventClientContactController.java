package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventClientContactService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ClientContactResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateClientContactRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateClientContactRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/client-contacts")
@RequiredArgsConstructor
public class EventClientContactController {

    private final EventClientContactService contactService;
    private final EventService eventService;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<ClientContactResponse>>> list(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        List<ClientContactResponse> contacts = contactService.listForEvent(resolvedId)
            .stream().map(ClientContactResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(contacts));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ClientContactResponse>> add(
        @PathVariable String eventId,
        @Valid @RequestBody CreateClientContactRequest request
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var contact = contactService.add(resolvedId, request.name(), request.email(), request.role());
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(ClientContactResponse.from(contact)));
    }

    @PatchMapping("/{contactId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ClientContactResponse>> update(
        @PathVariable String eventId,
        @PathVariable UUID contactId,
        @Valid @RequestBody UpdateClientContactRequest request
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        var contact = contactService.update(resolvedId, contactId, request.name(), request.email(), request.role());
        return ResponseEntity.ok(ApiResponse.success(ClientContactResponse.from(contact)));
    }

    @DeleteMapping("/{contactId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> remove(
        @PathVariable String eventId,
        @PathVariable UUID contactId
    ) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        contactService.remove(resolvedId, contactId);
        return ResponseEntity.noContent().build();
    }
}
