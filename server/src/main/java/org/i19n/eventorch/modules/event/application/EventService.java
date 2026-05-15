package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.BlockPropagation;
import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.domain.EventStatus;
import org.i19n.eventorch.modules.event.domain.EventType;
import org.i19n.eventorch.modules.event.domain.InvalidTransitionException;
import org.i19n.eventorch.modules.event.infrastructure.BlueprintReviewItemRepository;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.EventSpecification;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeEventStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateEventRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.EventListResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateEventRequest;
import org.i19n.eventorch.shared.config.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.i19n.eventorch.shared.dto.SortParser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "startDate", "updatedAt", "createdAt");

    private final EventRepository eventRepository;
    private final BlueprintReviewItemRepository blueprintReviewItemRepository;
    private final EventLifecycleStateMachine eventLifecycleStateMachine;
    private final TenantContext tenantContext;

    @Transactional
    public EventResponse createEvent(CreateEventRequest request) {
        Event event = new Event();
        event.setOrganizationId(tenantContext.getOrganizationId());
        event.setName(request.name());
        event.setDescription(request.description());
        event.setEventType(request.eventType() != null ? request.eventType() : EventType.CORPORATE_EVENT);
        event.setStatus(EventStatus.PLANNING);
        event.setBlockPropagation(BlockPropagation.SOFT);
        event.setVenueName(request.venueName());
        event.setVenueAddress(request.venueAddress());
        event.setTimezone(request.timezone() != null ? request.timezone() : "UTC");
        event.setStartDate(request.startDate());
        event.setEndDate(request.endDate());
        event.setCreatedBy(tenantContext.getUserId());

        Event saved = eventRepository.save(event);
        return EventResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public EventResponse findEventById(UUID eventId) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
        return EventResponse.from(event);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<EventListResponse> findAllEvents(int page, int size, String sort, EventStatus status,
                                                        String search) {
        Sort sortOrder = SortParser.parse(sort, ALLOWED_SORT_FIELDS, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        var spec = EventSpecification.build(tenantContext.getOrganizationId(), status, search);
        Page<Event> events = eventRepository.findAll(spec, pageable);

        Page<EventListResponse> responsePage = events.map(EventListResponse::from);
        return PaginatedResponse.from(responsePage);
    }

    @Transactional
    public EventResponse updateEvent(UUID eventId, UpdateEventRequest request) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isGraphLocked()) {
            if (request.name() != null || request.startDate() != null || request.endDate() != null) {
                throw new InvalidTransitionException(
                    "Cannot update name or dates while event is " + event.getStatus()
                        + ". Structural changes are locked.");
            }
        }

        if (request.name() != null) {
            event.setName(request.name());
        }
        if (request.description() != null) {
            event.setDescription(request.description());
        }
        if (request.eventType() != null) {
            event.setEventType(request.eventType());
        }
        if (request.venueName() != null) {
            event.setVenueName(request.venueName());
        }
        if (request.venueAddress() != null) {
            event.setVenueAddress(request.venueAddress());
        }
        if (request.timezone() != null) {
            event.setTimezone(request.timezone());
        }
        if (request.startDate() != null) {
            event.setStartDate(request.startDate());
        }
        if (request.endDate() != null) {
            event.setEndDate(request.endDate());
        }

        Event saved = eventRepository.save(event);
        return EventResponse.from(saved);
    }

    @Transactional
    public void deleteEvent(UUID eventId) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isGraphLocked()) {
            throw new InvalidTransitionException(
                "Cannot delete event while status is " + event.getStatus()
                    + ". Cancel the event first.");
        }

        blueprintReviewItemRepository.deleteByEventId(eventId);
        eventRepository.delete(event);
    }

    @Transactional
    public EventResponse changeStatusOfAnEvent(UUID eventId, ChangeEventStatusRequest request) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        EventStatus target = request.newStatus();
        event.transitionStatus(target, eventLifecycleStateMachine);
        Event saved = eventRepository.save(event);
        return EventResponse.from(saved);
    }

}
