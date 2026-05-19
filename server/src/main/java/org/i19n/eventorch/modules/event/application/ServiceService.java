package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.command.CreateServiceCommand;
import org.i19n.eventorch.modules.event.application.command.DeliverableCommand;
import org.i19n.eventorch.modules.event.application.command.UpdateServiceCommand;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.ServiceConfirmationNotReadyException;
import org.i19n.eventorch.modules.event.application.exception.ServiceNotFoundException;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.domain.model.ServiceDeliverable;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.stateMachine.ServiceStatusStateMachine;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDeliverableRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.modules.invitation.application.ProviderInvitationService;
import org.i19n.eventorch.modules.provider.application.ProviderNotFoundException;
import org.i19n.eventorch.modules.provider.domain.model.Provider;
import org.i19n.eventorch.modules.provider.infrastructure.ProviderRepository;
import org.i19n.eventorch.shared.config.TenantContext;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
@Slf4j
public class ServiceService {

    private final ServiceRepository serviceRepository;
    private final ServiceDeliverableRepository deliverableRepository;
    private final ServiceDependencyRepository dependencyRepository;
    private final EventRepository eventRepository;
    private final ProviderRepository providerRepository;
    private final ServiceStatusStateMachine serviceStatusStateMachine;
    private final TenantContext tenantContext;
    private final ProviderInvitationService invitationService;

    @Transactional
    public Service createService(UUID eventId, CreateServiceCommand command) {
        Event event = findEventOrThrow(eventId);
        assertBlueprintOpen(event);
        event.assertCanScheduleService(command.getScheduleStart(), command.getScheduleEnd());

        String code = generateNextCode(eventId);

        Service service = newServiceFrom(eventId, command, code);

        Service saved = serviceRepository.save(service);

        if (command.getDeliverables() != null && !command.getDeliverables().isEmpty()) {
            deliverableRepository.saveAll(buildDeliverables(saved.getId(), command.getDeliverables()));
        }

        if (saved.getProviderId() != null) {
            sendInviteForAttachedProvider(saved, event);
        }

        recalculateEventCounters(eventId);
        return saved;
    }


    @Transactional(readOnly = true)
    public List<Service> getServicesByEvent(UUID eventId) {
        return serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
    }

    @Transactional(readOnly = true)
    public Service getService(UUID serviceId) {
        return serviceRepository.findByIdAndOrganizationId(serviceId, tenantContext.getOrganizationId())
                                .orElseThrow(() -> new ServiceNotFoundException(serviceId));
    }

    @Transactional
    public Service updateService(UUID serviceId, UpdateServiceCommand command) {
        Service service = getService(serviceId);
        Event event = findEventOrThrow(service.getEventId());
        assertBlueprintOpen(event);

        UUID oldProviderId = service.getProviderId();

        if (command.getName() != null) service.setName(command.getName().trim());
        if (command.getTiming() != null) service.setTiming(command.getTiming());
        if (command.getProviderId() != null) service.setProviderId(command.getProviderId());
        if (command.getProviderName() != null) service.setProviderName(command.getProviderName());
        if (command.getBudgetPlanned() != null) service.setBudgetPlanned(command.getBudgetPlanned());
        if (command.getScheduleStart() != null) service.setScheduleStart(command.getScheduleStart());
        if (command.getScheduleEnd() != null) service.setScheduleEnd(command.getScheduleEnd());
        if (command.getNotes() != null) service.setNotes(command.getNotes());

        event.assertCanScheduleService(service.getScheduleStart(), service.getScheduleEnd());

        if (command.getDeliverables() != null) {
            deliverableRepository.deleteByServiceId(serviceId);
            deliverableRepository.saveAll(buildDeliverables(serviceId, command.getDeliverables()));
        }

        Service saved = serviceRepository.save(service);

        UUID newProviderId = saved.getProviderId();
        if (!java.util.Objects.equals(oldProviderId, newProviderId)) {
            if (oldProviderId != null) {
                invitationService.cancelPendingFor(serviceId, oldProviderId);
            }
            if (newProviderId != null) {
                sendInviteForAttachedProvider(saved, event);
            }
        }

        return saved;
    }

    @Transactional
    public void deleteService(UUID serviceId) {
        Service service = getService(serviceId);
        UUID eventId = service.getEventId();
        assertBlueprintOpen(eventId);

        deliverableRepository.deleteByServiceId(serviceId);
        dependencyRepository.deleteByUpstreamServiceIdOrDownstreamServiceId(serviceId, serviceId);
        serviceRepository.delete(service);
        recalculateEventCounters(eventId);
    }

    @Transactional
    public Service changeServiceStatus(UUID serviceId, ServiceStatus target) {
        Service service = getService(serviceId);
        if (target == ServiceStatus.CONFIRMED) {
            assertReadyToConfirm(service);
        }
        service.transitionStatus(target, serviceStatusStateMachine);

        Service saved = serviceRepository.save(service);
        if (target == ServiceStatus.COMPLETED || target == ServiceStatus.BLOCKED) {
            recalculateEventCounters(service.getEventId());
        }
        return saved;
    }

    private void assertReadyToConfirm(Service service) {
        List<String> requirements = confirmationRequirements(service);
        if (!requirements.isEmpty()) {
            throw new ServiceConfirmationNotReadyException(service.getId(), requirements);
        }
    }

    private List<String> confirmationRequirements(Service service) {
        List<String> requirements = new java.util.ArrayList<>();
        if (service.getScheduleStart() == null || service.getScheduleEnd() == null) {
            requirements.add("Set the service schedule.");
        }
        if (deliverableRepository.countByServiceId(service.getId()) == 0) {
            requirements.add("Add at least one deliverable.");
        }
        if (hasUnsatisfiedBlockingDependency(service)) {
            requirements.add("Resolve blocking dependencies before confirming this service.");
        }
        return requirements;
    }

    private boolean hasUnsatisfiedBlockingDependency(Service service) {
        List<ServiceDependency> dependencies = dependencyRepository.findByEventId(service.getEventId());
        java.util.Map<UUID, Service> serviceById = serviceRepository.findByEventIdOrderByCreatedAtAsc(service.getEventId())
            .stream()
            .collect(java.util.stream.Collectors.toMap(Service::getId, java.util.function.Function.identity()));
        for (ServiceDependency dependency : dependencies) {
            if (!dependency.isBlocking() || !dependency.getDownstreamServiceId().equals(service.getId())) {
                continue;
            }
            Service upstream = serviceById.get(dependency.getUpstreamServiceId());
            if (upstream != null && !satisfiesDependency(upstream)) {
                return true;
            }
        }
        return false;
    }

    private boolean satisfiesDependency(Service service) {
        return service.getStatus() == ServiceStatus.CONFIRMED
            || service.getStatus() == ServiceStatus.IN_PROGRESS
            || service.getStatus() == ServiceStatus.COMPLETED;
    }

    @Transactional(readOnly = true)
    public List<ServiceDeliverable> getDeliverables(UUID serviceId) {
        return deliverableRepository.findByServiceIdOrderByCreatedAtAsc(serviceId);
    }

    private String generateNextCode(UUID eventId) {
        long count = serviceRepository.countByEventId(eventId);
        return String.format("SVC-%03d", count + 1);
    }

    @Transactional
    public void recalculateEventCounters(UUID eventId) {
        Event event = findEventOrThrow(eventId);
        long total = serviceRepository.countByEventId(eventId);
        long completed = serviceRepository.countByEventIdAndStatus(eventId, ServiceStatus.COMPLETED);
        long blocked = serviceRepository.countByEventIdAndStatus(eventId, ServiceStatus.BLOCKED);

        event.setTotalServices((int) total);
        event.setCompletedServices((int) completed);
        event.setBlockedServices((int) blocked);
        eventRepository.save(event);
    }

    private Event findEventOrThrow(UUID eventId) {
        return eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
                              .orElseThrow(() -> new EventNotFoundException(eventId));
    }

    private void assertBlueprintOpen(Event event) {
        if (event.isGraphLocked()) {
            throw new InvalidTransitionException(
                "Blueprint is locked. Cannot modify services while event is " + event.getStatus() + ".");
        }
    }

    private void assertBlueprintOpen(UUID eventId) {
        assertBlueprintOpen(findEventOrThrow(eventId));
    }

    private Service newServiceFrom(UUID eventId, CreateServiceCommand command, String code) {
        Service service = new Service();
        service.setOrganizationId(tenantContext.getOrganizationId());
        service.setEventId(eventId);
        service.setCode(code);
        service.setName(command.getName().trim());
        if (command.getTiming() != null) {
            service.setTiming(command.getTiming());
        }
        service.setProviderId(command.getProviderId());
        service.setProviderName(command.getProviderName());
        service.setBudgetPlanned(command.getBudgetPlanned());
        service.setScheduleStart(command.getScheduleStart());
        service.setScheduleEnd(command.getScheduleEnd());
        service.setNotes(command.getNotes());
        service.setCreatedBy(tenantContext.getUserId());
        return service;
    }

    private List<ServiceDeliverable> buildDeliverables(UUID serviceId, List<DeliverableCommand> reqs) {
        return reqs.stream()
            .map(d -> {
                ServiceDeliverable sd = new ServiceDeliverable();
                sd.setServiceId(serviceId);
                sd.setDescription(d.getDescription());
                sd.setStatus(d.getStatus());
                sd.setDueDate(d.getDueDate());
                return sd;
            })
            .toList();
    }

    private void sendInviteForAttachedProvider(Service service, Event event) {
        Provider provider = providerRepository
            .findByIdAndOrganizationId(service.getProviderId(), tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(service.getProviderId()));

        if (provider.getContactPhone() == null || provider.getContactPhone().isBlank()) {
            log.warn("Skipping invitation for service={} provider={}: no contactPhone on provider.",
                service.getId(), provider.getId());
            return;
        }

        invitationService.invite(
            service.getId(),
            provider.getId(),
            provider.getName(),
            provider.getContactPhone(),
            service.getName(),
            event.getName(),
            event.getStartDate()
        );
    }

}
