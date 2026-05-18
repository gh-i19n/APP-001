package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.Service;
import org.i19n.eventorch.modules.event.domain.ServiceDependency;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.shared.config.TenantContext;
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
        Map<String, Service> servicesByName = new HashMap<>();
        Map<String, Service> servicesByTemplateKey = new HashMap<>();
        for (Service service : existingServices) {
            servicesByName.put(normalize(service.getName()), service);
        }

        int nextCodeNumber = existingServices.size() + 1;
        int attendeeCount = command.attendeeCount() != null ? command.attendeeCount() : 0;
        List<PlanGeneratedService> serviceResults = new ArrayList<>();

        for (PlanServiceTemplate template : PlanTemplateCatalog.servicesFor(
            event.getEventType(), command.effectiveComplexity())) {
            Service service = servicesByName.get(normalize(template.name()));
            boolean created = false;
            if (service == null) {
                service = new Service();
                service.setOrganizationId(tenantContext.getOrganizationId());
                service.setEventId(eventId);
                service.setCode(String.format("SVC-%03d", nextCodeNumber++));
                service.setName(template.name());
                service.setTiming(template.timing());
                service.setBudgetPlanned(estimateBudget(template, attendeeCount, command.shouldIncludeBudgetEstimates()));
                service.setCreatedBy(tenantContext.getUserId());
                service = serviceRepository.save(service);
                servicesByName.put(normalize(service.getName()), service);
                created = true;
            }
            servicesByTemplateKey.put(template.key(), service);
            serviceResults.add(new PlanGeneratedService(
                service.getId(),
                service.getCode(),
                service.getName(),
                service.getTiming(),
                service.getBudgetPlanned(),
                created
            ));
        }

        List<PlanGeneratedDependency> dependencyResults = createDependencies(eventId, servicesByTemplateKey);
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

    private List<PlanGeneratedDependency> createDependencies(UUID eventId, Map<String, Service> servicesByTemplateKey) {
        List<PlanGeneratedDependency> results = new ArrayList<>();
        for (PlanDependencyTemplate template : PlanTemplateCatalog.dependencies()) {
            Service upstream = servicesByTemplateKey.get(template.upstreamKey());
            Service downstream = servicesByTemplateKey.get(template.downstreamKey());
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
                dependency.setDependencyType(template.dependencyType());
                dependency.setBlocking(template.blocking());
                dependency.setLagDays(template.lagDays());
                dependency.setCreatedBy(tenantContext.getUserId());
                dependency = dependencyRepository.save(dependency);
                created = true;
            }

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
        return template.baseBudget().add(template.perAttendeeBudget().multiply(BigDecimal.valueOf(attendeeCount)));
    }

    private int countCreatedServices(List<PlanGeneratedService> services) {
        return (int) services.stream().filter(PlanGeneratedService::created).count();
    }

    private int countCreatedDependencies(List<PlanGeneratedDependency> dependencies) {
        return (int) dependencies.stream().filter(PlanGeneratedDependency::created).count();
    }

    private String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
