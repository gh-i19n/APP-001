package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.DependencyType;
import org.i19n.eventorch.modules.event.domain.Event;
import org.i19n.eventorch.modules.event.domain.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.ServiceDependency;
import org.i19n.eventorch.modules.event.infrastructure.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceDependencyRepository;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.i19n.eventorch.shared.config.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DependencyService {

    private final ServiceDependencyRepository dependencyRepository;
    private final ServiceRepository serviceRepository;
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;

    @Transactional
    public ServiceDependency createDependency(UUID eventId, CreateDependencyCommand command) {
        assertBlueprintOpen(eventId);
        assertServicesExist(eventId, command.upstreamServiceId(), command.downstreamServiceId());

        if (dependencyRepository.findByUpstreamServiceIdAndDownstreamServiceId(
                command.upstreamServiceId(), command.downstreamServiceId()).isPresent()) {
            throw new DuplicateDependencyException(
                command.upstreamServiceId().toString(), command.downstreamServiceId().toString());
        }

        assertNoCycle(eventId, command.upstreamServiceId(), command.downstreamServiceId());

        ServiceDependency dep = new ServiceDependency();
        dep.setOrganizationId(tenantContext.getOrganizationId());
        dep.setEventId(eventId);
        dep.setUpstreamServiceId(command.upstreamServiceId());
        dep.setDownstreamServiceId(command.downstreamServiceId());
        dep.setDependencyType(command.dependencyType() != null ? command.dependencyType() : DependencyType.FS);
        dep.setBlocking(command.isBlocking());
        dep.setLagDays(command.lagDays());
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
            .orElseThrow(() -> new RuntimeException("Dependency not found: " + dependencyId));
        assertBlueprintOpen(dep.getEventId());
        dependencyRepository.delete(dep);
    }

    private void assertNoCycle(UUID eventId, UUID upstream, UUID downstream) {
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

            List<ServiceDependency> deps = dependencyRepository.findByEventId(eventId);
            for (ServiceDependency dep : deps) {
                if (dep.getUpstreamServiceId().equals(current)) {
                    stack.push(dep.getDownstreamServiceId());
                }
            }
        }
    }

    private void assertServicesExist(UUID eventId, UUID... serviceIds) {
        for (UUID id : serviceIds) {
            serviceRepository.findById(id)
                .filter(s -> s.getEventId().equals(eventId))
                .orElseThrow(() -> new ServiceNotFoundException(id));
        }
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
