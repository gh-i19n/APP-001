package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.domain.EventStatus;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeEventStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateEventRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.EventListResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateEventRequest;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events")
@RequiredArgsConstructor
public class EventController {

    private final EventService eventService;

    @GetMapping
    public ResponseEntity<ApiResponse<PaginatedResponse<EventListResponse>>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "createdAt,desc") String sort,
        @RequestParam(required = false) EventStatus status,
        @RequestParam(required = false) String search
                                                                                 ) {
        PaginatedResponse<EventListResponse> result = eventService.findAllEvents(page, size, sort, status, search);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EventResponse>> create(
        @Valid @RequestBody CreateEventRequest request
                                                            ) {
        EventResponse response = eventService.createEvent(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{eventId}")
    public ResponseEntity<ApiResponse<EventResponse>> getById(@PathVariable UUID eventId) {
        EventResponse response = eventService.findEventById(eventId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/{eventId}")
    public ResponseEntity<ApiResponse<EventResponse>> update(
        @PathVariable UUID eventId,
        @Valid @RequestBody UpdateEventRequest request
                                                            ) {
        EventResponse response = eventService.updateEvent(eventId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{eventId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID eventId) {
        eventService.deleteEvent(eventId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{eventId}/status")
    public ResponseEntity<ApiResponse<EventResponse>> changeStatus(
        @PathVariable UUID eventId,
        @Valid @RequestBody ChangeEventStatusRequest request
                                                                  ) {
        EventResponse response = eventService.changeStatusOfAnEvent(eventId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
