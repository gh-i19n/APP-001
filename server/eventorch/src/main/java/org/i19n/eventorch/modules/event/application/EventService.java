package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.BlockPropagation;
import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.domain.EventStatus;
import org.i19n.eventorch.modules.event.domain.EventType;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeEventStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateEventRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.EventListResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateEventRequest;
import org.i19n.eventorch.shared.config.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventService {

    private final EventRepository eventRepository;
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
        Sort sortOrder = parseSort(sort);
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        Page<Event> events;
        UUID orgId = tenantContext.getOrganizationId();

        if (status != null && search != null && !search.isBlank()) {
            events = eventRepository.findByOrganizationIdAndNameContainingIgnoreCase(orgId, search, pageable);
            events = events.map(e -> e.getStatus() == status ? e : null);
        } else if (status != null) {
            events = eventRepository.findByOrganizationIdAndStatus(orgId, status, pageable);
        } else if (search != null && !search.isBlank()) {
            events = eventRepository.findByOrganizationIdAndNameContainingIgnoreCase(orgId, search, pageable);
        } else {
            events = eventRepository.findByOrganizationId(orgId, pageable);
        }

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

        eventRepository.delete(event);
    }

    @Transactional
    public EventResponse changeStatusOfAnEvent(UUID eventId, ChangeEventStatusRequest request) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        EventStatus target = request.newStatus();

        if (eventLifecycleStateMachine.isValidTransition(event.getStatus(), target)) {
            throw new InvalidTransitionException(
                "Cannot transition event from " + event.getStatus() + " to " + target
                    + ". Allowed: " + eventLifecycleStateMachine.allowedList(event.getStatus()));
        }

        event.transitionStatus(target, eventLifecycleStateMachine);
        Event saved = eventRepository.save(event);
        return EventResponse.from(saved);
    }

    private Sort parseSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        String[] parts = sort.split(",");
        String property = parts[0].trim();
        Sort.Direction direction = parts.length > 1 && "asc".equalsIgnoreCase(parts[1].trim())
            ? Sort.Direction.ASC
            : Sort.Direction.DESC;

        return switch (property) {
            case "name" -> Sort.by(direction, "name");
            case "startDate" -> Sort.by(direction, "startDate");
            case "updatedAt" -> Sort.by(direction, "updatedAt");
            default -> Sort.by(direction, "createdAt");
        };
    }
}
