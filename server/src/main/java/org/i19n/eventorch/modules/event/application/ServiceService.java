package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.Service;
import org.i19n.eventorch.modules.event.domain.ServiceDeliverable;
import org.i19n.eventorch.modules.event.domain.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.ServiceStatusStateMachine;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDeliverableRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateServiceRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.DeliverableRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateServiceRequest;
import org.i19n.eventorch.modules.invitation.application.ProviderInvitationService;
import org.i19n.eventorch.modules.provider.application.ProviderNotFoundException;
import org.i19n.eventorch.modules.provider.domain.Provider;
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
    public Service createService(UUID eventId, CreateServiceRequest request) {
        Event event = findEventOrThrow(eventId);
        assertBlueprintOpen(event);
        event.assertCanScheduleService(request.scheduleStart(), request.scheduleEnd());

        String code = generateNextCode(eventId);

        Service service = newServiceFrom(eventId, request, code);

        Service saved = serviceRepository.save(service);

        if (request.deliverables() != null && !request.deliverables().isEmpty()) {
            deliverableRepository.saveAll(buildDeliverables(saved.getId(), request.deliverables()));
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
    public Service updateService(UUID serviceId, UpdateServiceRequest request) {
        Service service = getService(serviceId);
        Event event = findEventOrThrow(service.getEventId());
        assertBlueprintOpen(event);

        UUID oldProviderId = service.getProviderId();

        if (request.name() != null) service.setName(request.name().trim());
        if (request.timing() != null) service.setTiming(request.timing());
        if (request.providerId() != null) service.setProviderId(request.providerId());
        if (request.providerName() != null) service.setProviderName(request.providerName());
        if (request.budgetPlanned() != null) service.setBudgetPlanned(request.budgetPlanned());
        if (request.scheduleStart() != null) service.setScheduleStart(request.scheduleStart());
        if (request.scheduleEnd() != null) service.setScheduleEnd(request.scheduleEnd());
        if (request.notes() != null) service.setNotes(request.notes());

        event.assertCanScheduleService(service.getScheduleStart(), service.getScheduleEnd());

        if (request.deliverables() != null) {
            deliverableRepository.deleteByServiceId(serviceId);
            deliverableRepository.saveAll(buildDeliverables(serviceId, request.deliverables()));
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
        service.transitionStatus(target, serviceStatusStateMachine);

        Service saved = serviceRepository.save(service);
        if (target == ServiceStatus.COMPLETED || target == ServiceStatus.BLOCKED) {
            recalculateEventCounters(service.getEventId());
        }
        return saved;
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

    private Service newServiceFrom(UUID eventId, CreateServiceRequest request, String code) {
        Service service = new Service();
        service.setOrganizationId(tenantContext.getOrganizationId());
        service.setEventId(eventId);
        service.setCode(code);
        service.setName(request.name().trim());
        if (request.timing() != null) {
            service.setTiming(request.timing());
        }
        service.setProviderId(request.providerId());
        service.setProviderName(request.providerName());
        service.setBudgetPlanned(request.budgetPlanned());
        service.setScheduleStart(request.scheduleStart());
        service.setScheduleEnd(request.scheduleEnd());
        service.setNotes(request.notes());
        service.setCreatedBy(tenantContext.getUserId());
        return service;
    }

    private List<ServiceDeliverable> buildDeliverables(UUID serviceId, List<DeliverableRequest> reqs) {
        return reqs.stream()
            .map(d -> {
                ServiceDeliverable sd = new ServiceDeliverable();
                sd.setServiceId(serviceId);
                sd.setDescription(d.description());
                sd.setStatus(d.status());
                sd.setDueDate(d.dueDate());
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
