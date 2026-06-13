package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPhase;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.planning.application.planning.EventFieldAutoResolveService;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.EventSpecification;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.i19n.eventorch.shared.dto.SortParser;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class EventService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "startDate", "updatedAt", "createdAt");
    private static final Pattern UUID_PATTERN =
        Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    private final EventRepository eventRepository;
    private final EventLifecycleStateMachine eventLifecycleStateMachine;
    private final TenantContext tenantContext;
    private final CorporateEventPlanRepository corporateEventPlanRepository;
    private final EventFieldAutoResolveService fieldAutoResolveService;

    @Transactional
    public Event createEvent(CreateEventCommand command) {
        Event event = new Event();
        event.setOrganizationId(tenantContext.getOrganizationId());
        event.setName(command.getName());
        event.setDescription(command.getDescription());
        event.setEventType(command.getEventType() != null ? command.getEventType() : EventType.CORPORATE_EVENT);
        event.setStatus(EventStatus.PLANNING);
        event.activatePhase(EventPhase.PLANNING);
        event.setBlockPropagation(BlockPropagation.SOFT);
        event.setVenueName(command.getVenueName());
        event.setVenueAddress(command.getVenueAddress());
        event.setTimezone(command.getTimezone() != null ? command.getTimezone() : "UTC");
        event.setStartDate(command.getStartDate());
        event.setEndDate(command.getEndDate());
        event.setAttendeeCount(command.getAttendeeCount());
        event.setPlanningBudget(command.getPlanningBudget());
        event.setCorporateClient(command.getCorporateClient());
        event.setLeadPlannerName(command.getLeadPlannerName());
        event.setLeadPlannerId(command.getLeadPlannerId());
        event.setPlanningDeadline(command.getPlanningDeadline());
        event.setPlanningCurrency(command.getPlanningCurrency());
        event.setCreatedBy(tenantContext.getUserId());

        // Pre-assign the UUID so slug/code can be derived before the first save.
        UUID newId = UUID.randomUUID();
        event.setId(newId);
        event.setSlug(generateSlug(event.getName(), newId));
        event.setEventCode(generateEventCode(event.getName(), newId));
        Event saved = eventRepository.save(event);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(UUID.randomUUID());
        plan.setEventId(saved.getId());
        plan.setEventName(saved.getName());
        plan.setCategory(saved.getEventType().name());
        plan.setStatus(EventPlanStatus.DRAFT);
        plan.setCreatedBy(tenantContext.getUserId());
        corporateEventPlanRepository.save(plan);

        return saved;
    }

    @Transactional(readOnly = true)
    public Event findEventById(UUID eventId) {
        return eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
    }

    /** Resolves an event by UUID string or slug — used by controllers whose URL param accepts both. */
    @Transactional(readOnly = true)
    public Event findEventByIdOrSlug(String idOrSlug) {
        if (UUID_PATTERN.matcher(idOrSlug).matches()) {
            return findEventById(UUID.fromString(idOrSlug));
        }
        return eventRepository.findBySlugAndOrganizationId(idOrSlug, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException("No event found for identifier: " + idOrSlug));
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

        Set<String> updatedFields = new HashSet<>();

        if (command.getName() != null) {
            event.setName(command.getName());
            event.setSlug(generateSlug(command.getName(), event.getId()));
            event.setEventCode(generateEventCode(command.getName(), event.getId()));
        }
        if (command.getDescription() != null) {
            event.setDescription(command.getDescription());
            updatedFields.add("description");
        }
        if (command.getEventType() != null) {
            event.setEventType(command.getEventType());
        }
        if (command.getVenueName() != null) {
            event.setVenueName(command.getVenueName());
            updatedFields.add("venueName");
        }
        if (command.getVenueAddress() != null) {
            event.setVenueAddress(command.getVenueAddress());
        }
        if (command.getTimezone() != null) {
            event.setTimezone(command.getTimezone());
        }
        if (command.getStartDate() != null) {
            event.setStartDate(command.getStartDate());
            updatedFields.add("startDate");
        }
        if (command.getEndDate() != null) {
            event.setEndDate(command.getEndDate());
            updatedFields.add("endDate");
        }
        if (command.getAttendeeCount() != null) {
            event.setAttendeeCount(command.getAttendeeCount());
            updatedFields.add("attendeeCount");
        }
        if (command.getPlanningBudget() != null) {
            event.setPlanningBudget(command.getPlanningBudget());
            updatedFields.add("planningBudget");
        }
        if (command.getCorporateClient() != null) {
            event.setCorporateClient(command.getCorporateClient());
        }
        if (command.getLeadPlannerName() != null) {
            event.setLeadPlannerName(command.getLeadPlannerName());
        }
        if (command.getLeadPlannerId() != null) {
            event.setLeadPlannerId(command.getLeadPlannerId());
        }
        if (command.getPlanningDeadline() != null) {
            event.setPlanningDeadline(command.getPlanningDeadline());
        }
        if (command.getPlanningCurrency() != null) {
            event.setPlanningCurrency(command.getPlanningCurrency());
        }

        Event saved = eventRepository.save(event);
        fieldAutoResolveService.autoResolveForUpdatedFields(eventId, updatedFields);
        return saved;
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
    public Event changeStatusOfAnEvent(UUID eventId, EventStatus target) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        event.transitionStatus(target, eventLifecycleStateMachine);
        return eventRepository.save(event);
    }

    @Transactional
    public Event activatePhase(String idOrSlug, EventPhase phase) {
        Event event = findEventByIdOrSlug(idOrSlug);
        event.activatePhase(phase);
        return eventRepository.save(event);
    }

    @Transactional
    public Event completePhase(String idOrSlug, EventPhase phase) {
        Event event = findEventByIdOrSlug(idOrSlug);
        event.completePhase(phase);
        return eventRepository.save(event);
    }

    // ---- slug / code generation ----

    /** Builds a URL-safe slug from the event name with a 6-char UUID suffix for uniqueness. */
    static String generateSlug(String name, UUID id) {
        String base = name.toLowerCase()
            .replaceAll("[^a-z0-9\\s-]", "")
            .trim()
            .replaceAll("\\s+", "-")
            .replaceAll("-+", "-")
            .replaceAll("^-|-$", "");
        if (base.isEmpty()) base = "event";
        if (base.length() > 80) base = base.substring(0, 80).replaceAll("-$", "");
        String suffix = id.toString().replace("-", "").substring(0, 6).toLowerCase();
        return base + "-" + suffix;
    }

    /** Builds a short display code — 4 alpha chars from the name + dash + 4 UUID hex chars. */
    static String generateEventCode(String name, UUID id) {
        String alpha = name.toUpperCase().replaceAll("[^A-Z]", "");
        String prefix = alpha.isEmpty() ? "EVNT"
            : alpha.length() >= 4 ? alpha.substring(0, 4)
            : (alpha + "XXXX").substring(0, 4);
        String idHex = id.toString().replace("-", "").toUpperCase();
        return prefix + "-" + idHex.substring(0, 4);
    }

}
