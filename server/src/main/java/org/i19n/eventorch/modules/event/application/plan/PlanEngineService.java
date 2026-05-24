package org.i19n.eventorch.modules.event.application.plan;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.ServiceService;
import org.i19n.eventorch.modules.event.application.plan.model.EventTypeDefinition;
import org.i19n.eventorch.modules.event.application.plan.model.PlanGeneratedDependency;
import org.i19n.eventorch.modules.event.application.plan.model.PlanGeneratedService;
import org.i19n.eventorch.modules.event.application.plan.model.PlanGenerationResult;
import org.i19n.eventorch.modules.event.application.command.GeneratePlanCommand;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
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
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class PlanEngineService {

    private final EventRepository eventRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceDependencyRepository dependencyRepository;
    private final PlannedServiceRepository plannedServiceRepository;
    private final PlannedDependencyRepository plannedDependencyRepository;
    private final ServiceService serviceService;
    private final TenantContext tenantContext;

    @Transactional
    public PlanGenerationResult generatePlan(UUID eventId, GeneratePlanCommand command) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));

        if (event.isGraphLocked()) {
            throw new InvalidTransitionException(
                "Blueprint is locked. Cannot generate a plan while event is " + event.getStatus() + ".");
        }

        List<Service> existingServices = serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        List<PlannedService> existingPlannedServices = plannedServiceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        Map<UUID, PlannedService> plannedByServiceId = new HashMap<>();
        for (PlannedService ps : existingPlannedServices) {
            plannedByServiceId.put(ps.getId(), ps);
        }
        Map<String, Service> servicesByName = new HashMap<>();
        Map<String, Service> servicesByTemplateKey = new HashMap<>();
        for (Service service : existingServices) {
            servicesByName.put(normalize(service.getName()), service);
        }

        if (command.getAttendeeCount() != null) {
            event.setAttendeeCount(command.getAttendeeCount());
        }
        if (command.getPlanningBudget() != null) {
            event.setPlanningBudget(command.getPlanningBudget());
        }

        int nextCodeNumber = existingServices.size() + 1;
        int attendeeCount = event.getAttendeeCount() != null ? event.getAttendeeCount() : 0;
        boolean includeBudgetEstimates = event.getPlanningBudget() != null || command.shouldIncludeBudgetEstimates();
        List<PlanGeneratedService> serviceResults = new ArrayList<>();
        EventTypeDefinition definition = PlanTemplateCatalog.definitionFor(
            event.getEventType(),
            command.effectiveComplexity()
        );

        for (PlanServiceTemplate template : definition.getRequiredServices()) {
            Service service = servicesByName.get(normalize(template.getName()));
            boolean created = false;
            BigDecimal budgetEstimate = estimateBudget(template, attendeeCount, includeBudgetEstimates);
            if (service == null) {
                service = new Service();
                service.setOrganizationId(tenantContext.getOrganizationId());
                service.setEventId(eventId);
                service.setCode(String.format("SVC-%03d", nextCodeNumber++));
                service.setName(template.getName());
                service.setTiming(template.getTiming());
                service.setBudgetPlanned(budgetEstimate);
                service.setCreatedBy(tenantContext.getUserId());
                service = serviceRepository.save(service);
                servicesByName.put(normalize(service.getName()), service);
                created = true;
            } else if (includeBudgetEstimates) {
                service.setBudgetPlanned(budgetEstimate);
                service = serviceRepository.save(service);
            }

            PlannedService planned = plannedByServiceId.get(service.getId());
            if (planned == null) {
                planned = new PlannedService();
                planned.setId(service.getId());
                planned.setOrganizationId(tenantContext.getOrganizationId());
                planned.setEventId(eventId);
                planned.setCode(service.getCode());
                planned.setName(service.getName());
                planned.setTiming(service.getTiming());
                planned.setBudgetPlanned(service.getBudgetPlanned());
                planned.setScheduleStart(service.getScheduleStart());
                planned.setScheduleEnd(service.getScheduleEnd());
                planned.setCreatedBy(tenantContext.getUserId());
            } else {
                planned.setBudgetPlanned(service.getBudgetPlanned());
            }
            plannedServiceRepository.save(planned);

            servicesByTemplateKey.put(template.getKey(), service);
            serviceResults.add(new PlanGeneratedService(
                service.getId(),
                service.getCode(),
                service.getName(),
                service.getTiming(),
                service.getBudgetPlanned(),
                created
            ));
        }

        List<PlanGeneratedDependency> dependencyResults = createDependencies(
            eventId,
            servicesByTemplateKey,
            definition.getDefaultDependencies()
        );
        serviceService.recalculateEventCounters(eventId);

        int createdServices = countCreatedServices(serviceResults);
        int createdDependencies = countCreatedDependencies(dependencyResults);
        return new PlanGenerationResult(
            createdServices,
            serviceResults.size() - createdServices,
            createdDependencies,
            dependencyResults.size() - createdDependencies,
            serviceResults,
            dependencyResults
        );
    }

    private List<PlanGeneratedDependency> createDependencies(
        UUID eventId,
        Map<String, Service> servicesByTemplateKey,
        List<PlanDependencyTemplate> dependencyTemplates
    ) {
        List<PlanGeneratedDependency> results = new ArrayList<>();
        for (PlanDependencyTemplate template : dependencyTemplates) {
            Service upstream = servicesByTemplateKey.get(template.getUpstreamKey());
            Service downstream = servicesByTemplateKey.get(template.getDownstreamKey());
            if (upstream == null || downstream == null) {
                continue;
            }

            ServiceDependency dependency = dependencyRepository
                .findByEventIdAndUpstreamServiceIdAndDownstreamServiceId(eventId, upstream.getId(), downstream.getId())
                .orElse(null);
            boolean created = false;
            if (dependency == null) {
                dependency = new ServiceDependency();
                dependency.setOrganizationId(tenantContext.getOrganizationId());
                dependency.setEventId(eventId);
                dependency.setUpstreamServiceId(upstream.getId());
                dependency.setDownstreamServiceId(downstream.getId());
                dependency.setDependencyType(template.getDependencyType());
                dependency.setBlocking(template.isBlocking());
                dependency.setLagDays(template.getLagDays());
                dependency.setCritical(template.isCritical());
                dependency.setReason(template.getReason());
                dependency.setCreatedBy(tenantContext.getUserId());
                dependency = dependencyRepository.save(dependency);
                created = true;
            }

            PlannedDependency plannedDep = plannedDependencyRepository
                .findByEventIdAndUpstreamPlannedServiceIdAndDownstreamPlannedServiceId(
                    eventId, upstream.getId(), downstream.getId())
                .orElse(null);
            if (plannedDep == null) {
                plannedDep = new PlannedDependency();
                plannedDep.setId(dependency.getId());
                plannedDep.setOrganizationId(tenantContext.getOrganizationId());
                plannedDep.setEventId(eventId);
                plannedDep.setUpstreamPlannedServiceId(upstream.getId());
                plannedDep.setDownstreamPlannedServiceId(downstream.getId());
                plannedDep.setDependencyType(template.getDependencyType());
                plannedDep.setBlocking(template.isBlocking());
                plannedDep.setLagDays(template.getLagDays());
                plannedDep.setReason(template.getReason());
                plannedDep.setCreatedBy(tenantContext.getUserId());
            }
            plannedDependencyRepository.save(plannedDep);

            results.add(new PlanGeneratedDependency(
                dependency.getId(),
                dependency.getUpstreamServiceId(),
                dependency.getDownstreamServiceId(),
                dependency.getDependencyType(),
                dependency.isBlocking(),
                dependency.getLagDays(),
                created
            ));
        }
        return results;
    }

    private BigDecimal estimateBudget(PlanServiceTemplate template, int attendeeCount, boolean includeBudgetEstimates) {
        if (!includeBudgetEstimates) {
            return null;
        }
        return template.getBaseBudget()
            .add(template.getPerAttendeeBudget().multiply(BigDecimal.valueOf(attendeeCount)));
    }

    private int countCreatedServices(List<PlanGeneratedService> services) {
        return (int) services.stream().filter(PlanGeneratedService::isCreated).count();
    }

    private int countCreatedDependencies(List<PlanGeneratedDependency> dependencies) {
        return (int) dependencies.stream().filter(PlanGeneratedDependency::isCreated).count();
    }

    private String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
