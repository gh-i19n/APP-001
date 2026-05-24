package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.infrastructure.repository.BlueprintReviewItemRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.EventSpecification;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.i19n.eventorch.shared.dto.SortParser;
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
    public Event createEvent(CreateEventCommand command) {
        Event event = new Event();
        event.setOrganizationId(tenantContext.getOrganizationId());
        event.setName(command.getName());
        event.setDescription(command.getDescription());
        event.setEventType(command.getEventType() != null ? command.getEventType() : EventType.CORPORATE_EVENT);
        event.setStatus(EventStatus.PLANNING);
        event.setBlockPropagation(BlockPropagation.SOFT);
        event.setVenueName(command.getVenueName());
        event.setVenueAddress(command.getVenueAddress());
        event.setTimezone(command.getTimezone() != null ? command.getTimezone() : "UTC");
        event.setStartDate(command.getStartDate());
        event.setEndDate(command.getEndDate());
        event.setAttendeeCount(command.getAttendeeCount());
        event.setPlanningBudget(command.getPlanningBudget());
        event.setCreatedBy(tenantContext.getUserId());

        return eventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public Event findEventById(UUID eventId) {
        return eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<Event> findAllEvents(int page, int size, String sort, EventStatus status,
                                                        String search) {
        Sort sortOrder = SortParser.parse(sort, ALLOWED_SORT_FIELDS, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        var spec = EventSpecification.build(tenantContext.getOrganizationId(), status, search);
        return PaginatedResponse.from(eventRepository.findAll(spec, pageable));
    }

    @Transactional
    public Event updateEvent(UUID eventId, UpdateEventCommand command) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isGraphLocked()) {
            if (command.getName() != null
                || command.getStartDate() != null
                || command.getEndDate() != null
                || command.getAttendeeCount() != null
                || command.getPlanningBudget() != null) {
                throw new InvalidTransitionException(
                    "Cannot update planning assumptions while event is " + event.getStatus()
                        + ". Structural changes are locked.");
            }
        }

        if (command.getName() != null) {
            event.setName(command.getName());
        }
        if (command.getDescription() != null) {
            event.setDescription(command.getDescription());
        }
        if (command.getEventType() != null) {
            event.setEventType(command.getEventType());
        }
        if (command.getVenueName() != null) {
            event.setVenueName(command.getVenueName());
        }
        if (command.getVenueAddress() != null) {
            event.setVenueAddress(command.getVenueAddress());
        }
        if (command.getTimezone() != null) {
            event.setTimezone(command.getTimezone());
        }
        if (command.getStartDate() != null) {
            event.setStartDate(command.getStartDate());
        }
        if (command.getEndDate() != null) {
            event.setEndDate(command.getEndDate());
        }
        if (command.getAttendeeCount() != null) {
            event.setAttendeeCount(command.getAttendeeCount());
        }
        if (command.getPlanningBudget() != null) {
            event.setPlanningBudget(command.getPlanningBudget());
        }

        return eventRepository.save(event);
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
    public Event changeStatusOfAnEvent(UUID eventId, EventStatus target) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        event.transitionStatus(target, eventLifecycleStateMachine);
        return eventRepository.save(event);
    }

}
