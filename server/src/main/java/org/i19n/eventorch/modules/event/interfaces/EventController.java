package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.enums.EventPhase;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeEventStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateEventRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.EventListResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateEventRequest;
import org.i19n.eventorch.shared.dto.ApiResponse;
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

import java.util.List;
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
        PaginatedResponse<Event> result = eventService.findAllEvents(page, size, sort, status, search);
        return ResponseEntity.ok(ApiResponse.success(toEventListResponse(result)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EventResponse>> create(
        @Valid @RequestBody CreateEventRequest request
                                                            ) {
        Event event = eventService.createEvent(new CreateEventCommand(
            request.name(),
            request.description(),
            request.eventType(),
            request.venueName(),
            request.venueAddress(),
            request.timezone(),
            request.startDate(),
            request.endDate(),
            request.attendeeCount(),
            request.planningBudget(),
            request.corporateClient(),
            request.leadPlannerName(),
            request.leadPlannerId(),
            request.planningTeamJson(),
            request.clientContactsJson(),
            request.planningDeadline(),
            request.planningCurrency()
        ));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(EventResponse.from(event)));
    }

    @GetMapping("/{eventId}")
    public ResponseEntity<ApiResponse<EventResponse>> getById(@PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PutMapping("/{eventId}")
    public ResponseEntity<ApiResponse<EventResponse>> update(
        @PathVariable UUID eventId,
        @Valid @RequestBody UpdateEventRequest request
                                                            ) {
        Event event = eventService.updateEvent(eventId, new UpdateEventCommand(
            request.name(),
            request.description(),
            request.eventType(),
            request.venueName(),
            request.venueAddress(),
            request.timezone(),
            request.startDate(),
            request.endDate(),
            request.attendeeCount(),
            request.planningBudget(),
            request.corporateClient(),
            request.leadPlannerName(),
            request.leadPlannerId(),
            request.planningTeamJson(),
            request.clientContactsJson(),
            request.planningDeadline(),
            request.planningCurrency()
        ));
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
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
        Event event = eventService.changeStatusOfAnEvent(eventId, request.newStatus());
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/phases/{phase}/activate")
    public ResponseEntity<ApiResponse<EventResponse>> activatePhase(
        @PathVariable String eventId,
        @PathVariable EventPhase phase
                                                                   ) {
        Event event = eventService.activatePhase(eventId, phase);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/phases/{phase}/complete")
    public ResponseEntity<ApiResponse<EventResponse>> completePhase(
        @PathVariable String eventId,
        @PathVariable EventPhase phase
                                                                   ) {
        Event event = eventService.completePhase(eventId, phase);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    private PaginatedResponse<EventListResponse> toEventListResponse(PaginatedResponse<Event> result) {
        return new PaginatedResponse<>(
            result.content().stream().map(EventListResponse::from).toList(),
            result.page(),
            result.size(),
            result.totalElements(),
            result.totalPages(),
            result.first(),
            result.last()
        );
    }
}
