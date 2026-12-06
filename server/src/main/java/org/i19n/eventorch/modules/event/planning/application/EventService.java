package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.command.CreateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.command.UpdateEventCommand;
import org.i19n.eventorch.modules.event.planning.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.planning.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPhase;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.audit.EventDeletionAudit;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.planning.application.planning.EventFieldAutoResolveService;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.OrgType;
import org.i19n.eventorch.modules.event.planning.domain.enums.TeamMemberLayer;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventDeletionAuditRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.EventSpecification;
import org.i19n.eventorch.modules.identity.application.MembershipService;
import org.i19n.eventorch.modules.identity.domain.OrgClaims;
import org.i19n.eventorch.modules.identity.infrastructure.UserRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.i19n.eventorch.shared.dto.SortParser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.core.PropertyReference;
import org.springframework.data.core.TypedPropertyPath;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;

import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.time.LocalDate;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EventService {

    private final ApplicationTime applicationTime;

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "startDate", "updatedAt", "createdAt");
    private static final Pattern UUID_PATTERN =
        Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");
    private static final Pattern SLUG_ID_SUFFIX_PATTERN =
        Pattern.compile(".*-([0-9a-fA-F]{6})$");

    private final EventRepository eventRepository;
    private final EventLifecycleStateMachine eventLifecycleStateMachine;
    private final TenantContext tenantContext;
    private final CorporateEventPlanRepository corporateEventPlanRepository;
    private final EventFieldAutoResolveService fieldAutoResolveService;
    private final BriefUnderstandingService briefUnderstandingService;
    private final ConceptBaselineService conceptBaselineService;
    private final org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService collaborationService;
    private final EventTeamMemberRepository teamMemberRepository;
    private final UserRepository userRepository;
    private final MembershipService membershipService;
    private final EventDeletionAuditRepository eventDeletionAuditRepository;

    @Transactional
    public Event createEvent(CreateEventCommand command) {
        UUID organizationId = tenantContext.getOrganizationId();
        if (!membershipService.hasClaim(tenantContext.getUserId(), organizationId,
                OrgClaims.OrgClaim.EVENTS_CREATE)) {
            throw new AccessDeniedException("Event creation is not permitted for this organization member.");
        }
        if (!command.isCreatedFromBrief() && command.getStartDate() == null) {
            throw new IllegalArgumentException("An event start date is required.");
        }
        if (command.getStartDate() != null && command.getEndDate() != null
                && command.getEndDate().isBefore(command.getStartDate())) {
            throw new IllegalArgumentException("Event end date must be on or after the start date.");
        }
        if (command.getLeadPlannerId() != null
                && !membershipService.isMember(command.getLeadPlannerId(), organizationId)) {
            throw new IllegalArgumentException("Lead planner must be an active organization member.");
        }

        Event event = new Event();
        event.setOrganizationId(organizationId);
        event.setDescription(command.getDescription());
        event.setEventType(command.getEventType() != null ? command.getEventType() : EventType.CORPORATE_EVENT);
        event.setStatus(EventStatus.PLANNING);
        event.activatePhase(EventPhase.PLANNING);
        event.startStage(EventStage.CONCEPT);
        event.setBlockPropagation(BlockPropagation.SOFT);
        event.setVenueName(command.getVenueName());
        event.setVenueAddress(command.getVenueAddress());
        event.setTimezone(command.getTimezone());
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
        event.setCreatedFromBrief(command.isCreatedFromBrief());

        // Pre-assign the UUID so slug/code can be derived before the first save.
        UUID newId = UUID.randomUUID();
        event.setId(newId);
        event.rename(command.getName());
        Event saved = eventRepository.save(event);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(UUID.randomUUID());
        plan.setEventId(saved.getId());
        plan.setEventName(saved.getName());
        plan.setCategory(saved.getEventType().name());
        plan.setStatus(EventPlanStatus.DRAFT);
        plan.setCreatedBy(tenantContext.getUserId());
        corporateEventPlanRepository.save(plan);

        // The creator is the event's Lead Planner: seed them onto the team so
        // they retain access and visibility once the event list and per-event
        // permissions are scoped to membership.
        seedCreatorAsLeadPlanner(saved);

        return saved;
    }

    private void seedCreatorAsLeadPlanner(Event event) {
        UUID creatorId = event.getCreatedBy();
        if (creatorId == null
            || teamMemberRepository.findByUserIdAndEventId(creatorId, event.getId()).isPresent()) {
            return;
        }
        String name = event.getLeadPlannerName();
        String email = null;
        var user = userRepository.findByIdAndOrganizationId(creatorId, event.getOrganizationId())
            .orElse(null);
        if (user != null) {
            String fullName = ((user.getFirstName() != null ? user.getFirstName() : "") + " "
                + (user.getLastName() != null ? user.getLastName() : "")).trim();
            if (!fullName.isBlank()) {
                name = fullName;
            }
            email = user.getEmail();
        }
        if (name == null || name.isBlank()) {
            name = email != null && !email.isBlank() ? email : "Lead Planner";
        }

        EventTeamMember member = new EventTeamMember();
        member.setId(UUID.randomUUID());
        member.setEventId(event.getId());
        member.setUserId(creatorId);
        member.setName(name);
        member.setEmail(email);
        member.setRole("Lead Planner");
        member.setOrgType(OrgType.INTERNAL);
        member.setLayer(TeamMemberLayer.PLANNING);
        member.setEventRole(EventRole.LEAD_PLANNER);
        teamMemberRepository.save(member);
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
        UUID organizationId = tenantContext.getOrganizationId();
        var exactMatch = eventRepository.findBySlugAndOrganizationId(idOrSlug, organizationId);
        if (exactMatch.isPresent()) {
            return exactMatch.get();
        }

        var suffixMatcher = SLUG_ID_SUFFIX_PATTERN.matcher(idOrSlug);
        if (suffixMatcher.matches()) {
            return eventRepository.findByIdPrefixAndOrganizationId(
                    suffixMatcher.group(1).toLowerCase(),
                    organizationId
                )
                .orElseThrow(() -> new EventNotFoundException(
                    "No event found for identifier: " + idOrSlug));
        }

        throw new EventNotFoundException("No event found for identifier: " + idOrSlug);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<Event> findAllEvents(int page, int size, String sort, EventStatus status,
                                                        String search, EventStage currentStage) {
        Sort sortOrder = SortParser.parse(sort, ALLOWED_SORT_FIELDS, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sortOrder);
        UUID organizationId = tenantContext.getOrganizationId();

        // events.view_all (org admins) sees every event; everyone else sees only
        // events they are a team member of (mirrors EventPermissions.can). A
        // member with no events gets an empty page rather than a malformed
        // empty IN clause.
        Collection<UUID> restrictToEventIds = visibleEventIds(organizationId);
        if (restrictToEventIds != null && restrictToEventIds.isEmpty()) {
            return PaginatedResponse.from(Page.empty(pageable));
        }

        var spec = EventSpecification.build(organizationId, status, search, restrictToEventIds, currentStage);
        return PaginatedResponse.from(eventRepository.findAll(spec, pageable));
    }

    /** Returns complete counts and the nearest dates across the caller's visible events. */
    @Transactional(readOnly = true)
    public EventPortfolioSnapshot portfolioSnapshot(LocalDate asOf) {
        UUID organizationId = tenantContext.getOrganizationId();
        Collection<UUID> restrictToEventIds = visibleEventIds(organizationId);
        boolean organizationWide = restrictToEventIds == null;
        if (restrictToEventIds != null && restrictToEventIds.isEmpty()) {
            return new EventPortfolioSnapshot(asOf, false, 0, 0, 0, 0, java.util.List.of());
        }

        var visible = EventSpecification.build(organizationId, null, null, restrictToEventIds);
        org.springframework.data.jpa.domain.Specification<Event> active = visible.and(
            (root, query, cb) -> root.get("status").in(
                EventStatus.PLANNING, EventStatus.COORDINATION, EventStatus.EXECUTION));
        long totalEvents = eventRepository.count(visible);
        long activeEvents = eventRepository.count(active);
        long conceptEvents = eventRepository.count(active.and(
            EventSpecification.build(organizationId, null, null, restrictToEventIds, EventStage.CONCEPT)));
        long coordinationEvents = eventRepository.count(active.and(
            EventSpecification.build(organizationId, null, null, restrictToEventIds, EventStage.COORDINATION)));
        var upcoming = eventRepository.findAll(
            active.and((root, query, cb) -> cb.greaterThanOrEqualTo(
                root.<LocalDate>get("startDate"), asOf)),
            PageRequest.of(0, 3, Sort.by(
                TypedPropertyPath.path(PropertyReference.of(Event::getStartDate)),
                TypedPropertyPath.path(PropertyReference.of(Event::getId))
            ).ascending())
        ).getContent();
        return new EventPortfolioSnapshot(asOf, organizationWide, totalEvents, activeEvents,
            conceptEvents, coordinationEvents, upcoming);
    }

    /** Null means the member has organization-wide view access. */
    private Collection<UUID> visibleEventIds(UUID organizationId) {
        if (!membershipService.isMember(tenantContext.getUserId(), organizationId)) {
            return Set.of();
        }
        if (membershipService.hasClaim(tenantContext.getUserId(), organizationId,
                OrgClaims.OrgClaim.EVENTS_VIEW_ALL)) {
            return null;
        }
        return teamMemberRepository.findByUserId(tenantContext.getUserId()).stream()
            .map(EventTeamMember::getEventId)
            .collect(Collectors.toSet());
    }


    @Transactional
    public Event updateEvent(UUID eventId, UpdateEventCommand command) {
        // Resolve the event inside the caller's organization before the baseline
        // guard locks it: a missing or other-tenant event is a 404, never a lock
        // on (or a message about) a record this caller cannot see.
        if (!eventRepository.existsByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())) {
            throw new EventNotFoundException(eventId);
        }
        conceptBaselineService.requireEditableEvent(eventId);
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isConceptLocked()) {
            throw new InvalidTransitionException(
                "The concept is client-approved and locked. Reopen it for amendment to make changes.");
        }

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
            if (!Objects.equals(event.getName(), command.getName())) updatedFields.add("name");
            event.rename(command.getName());
        }
        if (command.getDescription() != null) {
            if (!Objects.equals(event.getDescription(), command.getDescription())) updatedFields.add("description");
            event.setDescription(command.getDescription());
        }
        if (command.getVenueName() != null) {
            if (!Objects.equals(event.getVenueName(), command.getVenueName())) updatedFields.add("venueName");
            event.setVenueName(command.getVenueName());
        }
        if (command.getVenueAddress() != null) {
            if (!Objects.equals(event.getVenueAddress(), command.getVenueAddress())) updatedFields.add("venueAddress");
            event.setVenueAddress(command.getVenueAddress());
        }
        if (command.getTimezone() != null) {
            if (!Objects.equals(event.getTimezone(), command.getTimezone())) updatedFields.add("timezone");
            event.setTimezone(command.getTimezone());
        }
        if (command.getStartDate() != null) {
            if (!Objects.equals(event.getStartDate(), command.getStartDate())) updatedFields.add("startDate");
            event.setStartDate(command.getStartDate());
        }
        if (command.getEndDate() != null) {
            if (!Objects.equals(event.getEndDate(), command.getEndDate())) updatedFields.add("endDate");
            event.setEndDate(command.getEndDate());
        }
        if (event.datesInverted()) {
            throw new org.i19n.eventorch.modules.event.planning.domain.exception.InvalidScheduleException(
                "The event would end before it starts. Check the start and end dates.");
        }
        if (command.getAttendeeCount() != null) {
            if (!Objects.equals(event.getAttendeeCount(), command.getAttendeeCount())) updatedFields.add("attendeeCount");
            event.setAttendeeCount(command.getAttendeeCount());
        }
        if (command.getPlanningBudget() != null) {
            if (!Objects.equals(event.getPlanningBudget(), command.getPlanningBudget())) updatedFields.add("planningBudget");
            event.setPlanningBudget(command.getPlanningBudget());
        }
        if (command.getCorporateClient() != null) {
            if (!Objects.equals(event.getCorporateClient(), command.getCorporateClient())) updatedFields.add("corporateClient");
            event.setCorporateClient(command.getCorporateClient());
        }
        if (command.getPlanningCurrency() != null) {
            if (!Objects.equals(event.getPlanningCurrency(), command.getPlanningCurrency())) updatedFields.add("planningCurrency");
            event.setPlanningCurrency(command.getPlanningCurrency());
        }

        // Planner-operational fields are always editable on the form.
        if (command.getEventType() != null) {
            event.setEventType(command.getEventType());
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

        Event saved = eventRepository.save(event);
        briefUnderstandingService.synchronizeFromEventDetails(saved, updatedFields);
        fieldAutoResolveService.autoResolveForUpdatedFields(eventId, updatedFields);
        return saved;
    }

    /**
     * Batch lookup keyed by id — for callers (e.g. PortfolioWorkService) that
     * need to enrich a list of records from another aggregate with event
     * name/slug/status without an N+1 fetch per row. Intentionally not
     * organization-scoped: callers already sourced the ids from an
     * org-scoped query, so re-filtering here would be redundant.
     */
    @Transactional(readOnly = true)
    public Map<UUID, Event> findEventsByIds(Collection<UUID> ids) {
        return eventRepository.findAllById(ids).stream()
            .collect(Collectors.toMap(Event::getId, event -> event));
    }

    @Transactional
    public void deleteEvent(UUID eventId) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isGraphLocked() && event.getStatus() != EventStatus.CANCELLED
                && event.getStatus() != EventStatus.COMPLETED) {
            throw new InvalidTransitionException(
                "Cannot delete event while status is " + event.getStatus()
                    + ". Cancel the event first.");
        }

        retainDeletionEvidence(event);
        eventRepository.delete(event);
    }

    /**
     * Records only the deletion decision and event identity before cascading
     * removes operational rows. Detailed work, comments, and documents are
     * intentionally not copied into the retained audit record.
     */
    private void retainDeletionEvidence(Event event) {
        EventDeletionAudit audit = new EventDeletionAudit();
        audit.setOrganizationId(event.getOrganizationId());
        audit.setEventId(event.getId());
        audit.setEventName(event.getName());
        audit.setEventStatus(event.getStatus().name());
        audit.setDeletedBy(tenantContext.getUserId());
        audit.setDeletedAt(applicationTime.now());
        audit.setReason("Event deleted by an authorized organization member.");
        eventDeletionAuditRepository.save(audit);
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

    @Transactional
    public Event startStage(String idOrSlug, EventStage stage) {
        Event event = findEventByIdOrSlug(idOrSlug);
        event.startStage(stage);
        Event saved = eventRepository.save(event);
        recordStageTransition(saved, stage, "STAGE_STARTED",
            stageLabel(stage) + " started");
        return saved;
    }

    @Transactional
    public Event markStageReady(String idOrSlug, EventStage stage) {
        Event event = findEventByIdOrSlug(idOrSlug);
        event.markStageReady(stage);
        Event saved = eventRepository.save(event);
        recordStageTransition(saved, stage, "STAGE_READY",
            stageLabel(stage) + " is ready for its gate");
        return saved;
    }

    @Transactional
    public Event completeStage(String idOrSlug, EventStage stage) {
        Event event = findEventByIdOrSlug(idOrSlug);
        event.completeStage(stage);
        Event saved = eventRepository.save(event);
        recordStageTransition(saved, stage, "STAGE_COMPLETED",
            stageLabel(stage) + " passed its gate");
        return saved;
    }

    /**
     * Stage transitions are important domain mutations: they emit an activity
     * entry and notify the whole planning team (gate changes — "ready for gate",
     * "passed its gate" — are what the team plans around), never just the lead
     * planner. The actor who triggered the change is skipped by notifyUser.
     */
    private void recordStageTransition(Event event, EventStage stage, String type, String summary) {
        UUID actorId = tenantContext.getUserId();
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            type,
            "EVENT",
            event.getId(),
            actorId,
            summary,
            null
        );
        notifyPlanningTeam(event, actorId, type, summary);
    }

    /** Notifies every planning-team member of the event (plus the lead planner and creator), except the actor. */
    private void notifyPlanningTeam(Event event, UUID actorId, String type, String summary) {
        Set<UUID> recipients = new LinkedHashSet<>();
        if (event.getLeadPlannerId() != null) {
            recipients.add(event.getLeadPlannerId());
        }
        if (event.getCreatedBy() != null) {
            recipients.add(event.getCreatedBy());
        }
        teamMemberRepository.findByEventIdOrderByCreatedAtAsc(event.getId()).stream()
            .map(EventTeamMember::getUserId)
            .filter(Objects::nonNull)
            .forEach(recipients::add);

        for (UUID recipientId : recipients) {
            collaborationService.notifyUser(
                event,
                recipientId,
                actorId,
                type,
                summary,
                event.getName(),
                "EVENT",
                event.getId()
            );
        }
    }

    private String stageLabel(EventStage stage) {
        String name = stage.name().toLowerCase();
        return Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }

}
