package org.i19n.eventorch.modules.event.application.plan;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedDependency;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedRisk;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedService;
import org.i19n.eventorch.modules.event.application.plan.port.PlanProposalGateway;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.model.PlannedDependency;
import org.i19n.eventorch.modules.event.domain.model.PlannedService;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannedDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlannedServiceRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRepository;
import org.i19n.eventorch.shared.infrastructure.TenantContext;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Slf4j
public class PlanProposalService {

    private final PlanProposalGateway proposalGateway;
    private final PlanProposalValidator proposalValidator;
    private final EventRepository eventRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceDependencyRepository dependencyRepository;
    private final PlannedServiceRepository plannedServiceRepository;
    private final PlannedDependencyRepository plannedDependencyRepository;
    private final TenantContext tenantContext;

    @org.springframework.transaction.annotation.Transactional
    public PlanProposal generateFromBrief(UUID eventId, String rawBrief, BriefInterpretation briefData) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new RuntimeException("Event not found: " + eventId));

        PlanProposalGateway.ProposalPrompt prompt = new PlanProposalGateway.ProposalPrompt(rawBrief, briefData);
        PlanProposal proposal = proposalGateway.generateProposal(prompt);

        persistBriefToEvent(event, proposal.briefData());

        List<String> validationErrors = proposalValidator.validate(proposal);
        if (!validationErrors.isEmpty()) {
            log.warn("Plan proposal validation failed for event {}: {}", eventId, validationErrors);
            return new PlanProposal(
                proposal.rawBrief(), proposal.briefData(),
                proposal.services(), proposal.dependencies(), proposal.risks(),
                mergeMissingFields(proposal.missingFields(), validationErrors)
            );
        }

        persistServicesAndDependencies(event, proposal);

        log.info("plan_proposal_generated eventId={} services={} dependencies={} risks={}",
            eventId, proposal.services().size(), proposal.dependencies().size(), proposal.risks().size());

        return proposal;
    }

    private void persistBriefToEvent(Event event, BriefInterpretation brief) {
        if (brief == null) return;
        if (brief.attendeeCount() != null) event.setAttendeeCount(brief.attendeeCount());
        if (brief.planningBudget() != null) event.setPlanningBudget(brief.planningBudget());
        if (brief.startDate() != null) event.setStartDate(brief.startDate());
        if (brief.endDate() != null) event.setEndDate(brief.endDate());
        if (brief.venueName() != null) event.setVenueName(brief.venueName());
        if (brief.venueAddress() != null) event.setVenueAddress(brief.venueAddress());
        if (brief.eventName() != null) event.setName(brief.eventName());
        if (brief.eventType() != null) event.setEventType(brief.eventType());
        eventRepository.save(event);
    }

    private void persistServicesAndDependencies(Event event, PlanProposal proposal) {
        UUID eventId = event.getId();
        UUID orgId = tenantContext.getOrganizationId();
        UUID userId = tenantContext.getUserId();

        List<Service> existingServices = serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        Map<String, Service> serviceByName = new HashMap<>();
        for (Service s : existingServices) {
            serviceByName.put(normalize(s.getName()), s);
        }

        List<PlannedService> existingPlanned = plannedServiceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        Map<UUID, PlannedService> plannedByServiceId = new HashMap<>();
        for (PlannedService ps : existingPlanned) {
            plannedByServiceId.put(ps.getId(), ps);
        }

        int nextCode = existingServices.size() + 1;
        Map<String, Service> createdServiceByName = new HashMap<>();

        for (ProposedService proposed : proposal.services()) {
            String normalized = normalize(proposed.name());
            Service service = serviceByName.get(normalized);
            if (service == null) {
                service = new Service();
                service.setOrganizationId(orgId);
                service.setEventId(eventId);
                service.setCode(String.format("SVC-%03d", nextCode++));
                service.setName(proposed.name().trim());
                service.setTiming(proposed.timing() != null ? proposed.timing() : ServiceTiming.EVENT_DAY);
                service.setBudgetPlanned(proposed.budgetEstimate());
                service.setScheduleStart(proposed.scheduleStart());
                service.setScheduleEnd(proposed.scheduleEnd());
                service.setNotes(proposed.notes());
                service.setCreatedBy(userId);
                service = serviceRepository.save(service);
            } else {
                service.setBudgetPlanned(proposed.budgetEstimate());
                service = serviceRepository.save(service);
            }

            PlannedService planned = plannedByServiceId.get(service.getId());
            if (planned == null) {
                planned = new PlannedService();
                planned.setId(service.getId());
                planned.setOrganizationId(orgId);
                planned.setEventId(eventId);
                planned.setCode(service.getCode());
                planned.setName(service.getName());
                planned.setTiming(service.getTiming());
                planned.setBudgetPlanned(service.getBudgetPlanned());
                planned.setCreatedBy(userId);
            } else {
                planned.setBudgetPlanned(service.getBudgetPlanned());
            }
            plannedServiceRepository.save(planned);

            createdServiceByName.put(normalize(proposed.name()), service);
        }

        for (ProposedDependency proposed : proposal.dependencies()) {
            Service upstream = createdServiceByName.get(normalize(proposed.upstreamServiceName()));
            Service downstream = createdServiceByName.get(normalize(proposed.downstreamServiceName()));
            if (upstream == null || downstream == null) continue;

            ServiceDependency dep = dependencyRepository
                .findByEventIdAndUpstreamServiceIdAndDownstreamServiceId(eventId, upstream.getId(), downstream.getId())
                .orElse(null);
            if (dep == null) {
                dep = new ServiceDependency();
                dep.setOrganizationId(orgId);
                dep.setEventId(eventId);
                dep.setUpstreamServiceId(upstream.getId());
                dep.setDownstreamServiceId(downstream.getId());
                dep.setDependencyType(proposed.dependencyType() != null ? proposed.dependencyType() : DependencyType.FS);
                dep.setBlocking(proposed.blocking());
                dep.setLagDays(proposed.lagDays());
                dep.setCritical(true);
                dep.setReason(proposed.reason());
                dep.setCreatedBy(userId);
                dep = dependencyRepository.save(dep);
            }

            PlannedDependency plannedDep = plannedDependencyRepository
                .findByEventIdAndUpstreamPlannedServiceIdAndDownstreamPlannedServiceId(
                    eventId, upstream.getId(), downstream.getId())
                .orElse(null);
            if (plannedDep == null) {
                plannedDep = new PlannedDependency();
                plannedDep.setId(dep.getId());
                plannedDep.setOrganizationId(orgId);
                plannedDep.setEventId(eventId);
                plannedDep.setUpstreamPlannedServiceId(upstream.getId());
                plannedDep.setDownstreamPlannedServiceId(downstream.getId());
                plannedDep.setDependencyType(proposed.dependencyType() != null ? proposed.dependencyType() : DependencyType.FS);
                plannedDep.setBlocking(proposed.blocking());
                plannedDep.setLagDays(proposed.lagDays());
                plannedDep.setReason(proposed.reason());
                plannedDep.setCreatedBy(userId);
                plannedDependencyRepository.save(plannedDep);
            }
        }

        log.info("persisted plan proposal eventId={} services={}", eventId, proposal.services().size());
    }

    private List<String> mergeMissingFields(List<String> aiMissing, List<String> validationErrors) {
        List<String> merged = new ArrayList<>(aiMissing);
        for (String err : validationErrors) {
            if (!merged.contains(err)) merged.add(err);
        }
        return List.copyOf(merged);
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
