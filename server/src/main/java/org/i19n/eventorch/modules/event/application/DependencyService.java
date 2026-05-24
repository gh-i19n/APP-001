package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.command.CreateDependencyCommand;
import org.i19n.eventorch.modules.event.application.exception.CircularDependencyException;
import org.i19n.eventorch.modules.event.application.exception.DependencyNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.DuplicateDependencyException;
import org.i19n.eventorch.modules.event.application.exception.EventNotFoundException;
import org.i19n.eventorch.modules.event.application.exception.ServiceNotFoundException;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.model.Service;
import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRepository;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class DependencyService {

    private final ServiceDependencyRepository dependencyRepository;
    private final ServiceRepository serviceRepository;
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;

    @Transactional
    public ServiceDependency createDependency(UUID eventId, CreateDependencyCommand command) {
        assertBlueprintOpen(eventId);
        Service upstreamService = findServiceInEvent(eventId, command.getUpstreamServiceId());
        Service downstreamService = findServiceInEvent(eventId, command.getDownstreamServiceId());

        if (dependencyRepository.findByUpstreamServiceIdAndDownstreamServiceId(
                command.getUpstreamServiceId(), command.getDownstreamServiceId()).isPresent()) {
            throw new DuplicateDependencyException(
                command.getUpstreamServiceId().toString(), command.getDownstreamServiceId().toString());
        }

        assertNoCycle(eventId, command.getUpstreamServiceId(), command.getDownstreamServiceId());

        ServiceDependency dep = new ServiceDependency();
        dep.setOrganizationId(tenantContext.getOrganizationId());
        dep.setEventId(eventId);
        dep.setUpstreamServiceId(command.getUpstreamServiceId());
        dep.setDownstreamServiceId(command.getDownstreamServiceId());
        dep.setDependencyType(command.getDependencyType() != null ? command.getDependencyType() : DependencyType.FS);
        dep.setBlocking(command.isBlocking());
        dep.setLagDays(command.getLagDays());
        dep.setCritical(command.getCritical() != null ? command.getCritical() : command.isBlocking());
        dep.setReason(resolveReason(command.getReason(), upstreamService, downstreamService));
        dep.setCreatedBy(tenantContext.getUserId());

        return dependencyRepository.save(dep);
    }

    @Transactional(readOnly = true)
    public List<ServiceDependency> getDependenciesByEvent(UUID eventId) {
        return dependencyRepository.findByEventId(eventId);
    }

    @Transactional
    public void deleteDependency(UUID dependencyId) {
        ServiceDependency dep = dependencyRepository.findById(dependencyId)
            .orElseThrow(() -> new DependencyNotFoundException(dependencyId));
        assertBlueprintOpen(dep.getEventId());
        dependencyRepository.delete(dep);
    }

    private void assertNoCycle(UUID eventId, UUID upstream, UUID downstream) {
        Map<UUID, List<UUID>> adjacency = new HashMap<>();
        for (ServiceDependency dep : dependencyRepository.findByEventId(eventId)) {
            adjacency.computeIfAbsent(dep.getUpstreamServiceId(), k -> new ArrayList<>())
                .add(dep.getDownstreamServiceId());
        }

        Set<UUID> visited = new HashSet<>();
        Deque<UUID> stack = new ArrayDeque<>();
        stack.push(downstream);

        while (!stack.isEmpty()) {
            UUID current = stack.pop();
            if (current.equals(upstream)) {
                throw new CircularDependencyException(
                    "Adding this dependency would create a cycle involving service " + upstream);
            }
            if (!visited.add(current)) continue;

            for (UUID next : adjacency.getOrDefault(current, List.of())) {
                stack.push(next);
            }
        }
    }

    private Service findServiceInEvent(UUID eventId, UUID serviceId) {
        return serviceRepository.findById(serviceId)
            .filter(service -> service.getEventId().equals(eventId))
            .orElseThrow(() -> new ServiceNotFoundException(serviceId));
    }

    private String resolveReason(
        String requestedReason,
        Service upstream,
        Service downstream
    ) {
        if (requestedReason != null && !requestedReason.isBlank()) {
            return requestedReason.trim();
        }
        return downstream.getName() + " depends on " + upstream.getName() + " readiness.";
    }

    private void assertBlueprintOpen(UUID eventId) {
        Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new EventNotFoundException(eventId));
        if (event.isGraphLocked()) {
            throw new InvalidTransitionException(
                "Blueprint is locked. Cannot modify dependencies while event is " + event.getStatus() + ".");
        }
    }
}
