package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CompleteStageService;
import org.i19n.eventorch.modules.event.planning.application.MarkStageReadyService;
import org.i19n.eventorch.modules.event.planning.application.ConceptAmendmentService;
import org.i19n.eventorch.modules.event.planning.application.EventIdResolver;
import org.i19n.eventorch.modules.event.planning.application.EventImpactService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventPortfolioSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.StageReadinessService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPhase;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRoleScope;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ChangeEventStatusRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateEventRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventListResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.StageReadinessResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateEventRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.format.annotation.DateTimeFormat;

import java.util.List;
import java.time.LocalDate;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/events")
@RequiredArgsConstructor
public class EventController {

    private final EventService eventService;
    private final EventIdResolver eventIdResolver;
    private final StageReadinessService stageReadinessService;
    private final CompleteStageService completeStageService;
    private final MarkStageReadyService markStageReadyService;
    private final ConceptAmendmentService conceptAmendmentService;
    private final EventImpactService eventImpactService;
    private final org.i19n.eventorch.modules.event.planning.application.EventPermissions eventPermissions;
    private final org.i19n.eventorch.shared.TenantContext tenantContext;

    @GetMapping
    public ResponseEntity<ApiResponse<PaginatedResponse<EventListResponse>>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt,desc") String sort,
            @RequestParam(required = false) EventStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) EventStage currentStage) {
        PaginatedResponse<Event> result = eventService.findAllEvents(page, size, sort, status, search, currentStage);
        return ResponseEntity.ok(ApiResponse.success(toEventListResponse(result)));
    }

    @GetMapping("/portfolio-snapshot")
    public ResponseEntity<ApiResponse<EventPortfolioSnapshotResponse>> portfolioSnapshot(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf) {
        return ResponseEntity.ok(ApiResponse.success(
            EventPortfolioSnapshotResponse.from(eventService.portfolioSnapshot(asOf))));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EventResponse>> create(
            @Valid @RequestBody CreateEventRequest request) {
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
                request.planningDeadline(),
                request.planningCurrency(),
                Boolean.TRUE.equals(request.createdFromBrief())));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(EventResponse.from(event)));
    }

    @GetMapping("/{eventId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<EventResponse>> getById(@PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        UUID userId = tenantContext.getUserId();
        var role = eventPermissions.roleOf(event.getId(), userId);
        List<String> permissions = eventPermissions.permissionsOf(event.getId(), userId).stream()
                .map(Enum::name).toList();
        List<String> actions = eventPermissions.eventActionsOf(event.getId(), userId).stream()
                .map(Enum::name).toList();
        var packageActions = eventPermissions.scopedActionsOf(event.getId(), userId, EventRoleScope.PACKAGE)
                .entrySet().stream().collect(Collectors.toMap(
                    java.util.Map.Entry::getKey,
                    entry -> entry.getValue().stream().map(Enum::name).toList()));
        var serviceActions = eventPermissions.scopedActionsOf(event.getId(), userId, EventRoleScope.SERVICE)
                .entrySet().stream().collect(Collectors.toMap(
                    java.util.Map.Entry::getKey,
                    entry -> entry.getValue().stream().map(Enum::name).toList()));
        return ResponseEntity.ok(ApiResponse.success(
                EventResponse.from(event, role != null ? role.name() : null, permissions, actions,
                    packageActions, serviceActions)));
    }

    @PutMapping("/{eventId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<EventResponse>> update(
            @PathVariable String eventId,
            @Valid @RequestBody UpdateEventRequest request) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Event event = eventService.updateEvent(resolvedId, new UpdateEventCommand(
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
                request.planningDeadline(),
                request.planningCurrency()));
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @DeleteMapping("/{eventId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable String eventId) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        eventService.deleteEvent(resolvedId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{eventId}/status")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<EventResponse>> changeStatus(
            @PathVariable String eventId,
            @Valid @RequestBody ChangeEventStatusRequest request) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        Event event = eventService.changeStatusOfAnEvent(resolvedId, request.newStatus());
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/phases/{phase}/activate")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_LIFECYCLE')")
    public ResponseEntity<ApiResponse<EventResponse>> activatePhase(
            @PathVariable String eventId,
            @PathVariable EventPhase phase) {
        Event event = eventService.activatePhase(eventId, phase);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/phases/{phase}/complete")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_LIFECYCLE')")
    public ResponseEntity<ApiResponse<EventResponse>> completePhase(
            @PathVariable String eventId,
            @PathVariable EventPhase phase) {
        Event event = eventService.completePhase(eventId, phase);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/stages/{stage}/start")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_LIFECYCLE')")
    public ResponseEntity<ApiResponse<EventResponse>> startStage(
            @PathVariable String eventId,
            @PathVariable EventStage stage) {
        Event event = eventService.startStage(eventId, stage);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/stages/{stage}/ready")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_LIFECYCLE')")
    public ResponseEntity<ApiResponse<EventResponse>> markStageReady(
            @PathVariable String eventId,
            @PathVariable EventStage stage) {
        Event event = markStageReadyService.markStageReady(eventId, stage);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @PatchMapping("/{eventId}/stages/{stage}/complete")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_LIFECYCLE')")
    public ResponseEntity<ApiResponse<EventResponse>> completeStage(
            @PathVariable String eventId,
            @PathVariable EventStage stage) {
        Event event = completeStageService.completeStage(eventId, stage);
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    @GetMapping("/{eventId}/stages/{stage}/readiness")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<StageReadinessResponse>> stageReadiness(
            @PathVariable String eventId,
            @PathVariable EventStage stage) {
        StageReadinessResponse readiness = stageReadinessService.evaluate(eventId, stage);
        return ResponseEntity.ok(ApiResponse.success(readiness));
    }

    @GetMapping("/{eventId}/concept/reopen-impact")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<EventImpactService.ConceptReopenImpact>> reopenImpact(
            @PathVariable String eventId) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        return ResponseEntity.ok(ApiResponse.success(eventImpactService.reopenImpactSummary(resolvedId)));
    }

    @PostMapping("/{eventId}/concept/reopen")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<EventResponse>> reopenConcept(
            @PathVariable String eventId,
            @RequestBody ReopenConceptRequest request) {
        Event event = conceptAmendmentService.reopenForAmendment(eventId, request.reason());
        return ResponseEntity.ok(ApiResponse.success(EventResponse.from(event)));
    }

    public record ReopenConceptRequest(String reason) {
    }

    private PaginatedResponse<EventListResponse> toEventListResponse(PaginatedResponse<Event> result) {
        var eventIds = result.content().stream().map(Event::getId).toList();
        var permissions = eventPermissions.permissionsForEvents(eventIds, tenantContext.getUserId());
        return new PaginatedResponse<>(
                result.content().stream().map(event -> EventListResponse.from(event,
                    permissions.getOrDefault(event.getId(), java.util.Set.of()).stream()
                        .map(Enum::name).sorted().toList())).toList(),
                result.page(),
                result.size(),
                result.totalElements(),
                result.totalPages(),
                result.first(),
                result.last());
    }
}
