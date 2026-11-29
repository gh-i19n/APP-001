package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventToolActivation;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventToolActivationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ToolActivationService {

    private final ApplicationTime applicationTime;

    private final ToolRegistry toolRegistry;
    private final EventToolActivationRepository activationRepository;

    public record EventToolView(
            String toolId,
            String displayName,
            String description,
            EventCapability capability,
            boolean active,
            UUID activatedBy,
            Instant activatedAt) {
    }

    @Transactional(readOnly = true)
    public List<EventToolView> getToolsForEvent(UUID eventId) {
        Map<String, EventToolActivation> activationsByToolId = activationRepository
                .findByEventId(eventId).stream()
                .collect(Collectors.toMap(EventToolActivation::getToolId, Function.identity()));

        return toolRegistry.getAll().stream()
                .map(def -> {
                    EventToolActivation activation = activationsByToolId.get(def.toolId());
                    boolean active = activation != null && activation.isActive();
                    UUID activatedBy = active && activation != null ? activation.getActivatedBy() : null;
                    Instant activatedAt = active && activation != null ? activation.getActivatedAt() : null;
                    return new EventToolView(
                            def.toolId(), def.displayName(), def.description(), def.capability(),
                            active,
                            activatedBy,
                            activatedAt);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EventToolView> getToolsForCapability(UUID eventId, EventCapability capability) {
        return getToolsForEvent(eventId).stream()
                .filter(t -> t.capability() == capability)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<EventToolView> getAllowedToolsForRole(UUID eventId, EventRole role) {
        List<String> allowedToolIds = toolRegistry.getAllowedFor(role).stream()
                .map(ToolRegistry.ToolDefinition::toolId)
                .toList();
        return getToolsForEvent(eventId).stream()
                .filter(t -> allowedToolIds.contains(t.toolId()))
                .toList();
    }

    @Transactional
    public EventToolActivation activate(UUID eventId, String toolId, UUID activatedBy) {
        if (!toolRegistry.exists(toolId)) {
            throw new IllegalArgumentException("Unknown tool: " + toolId);
        }
        EventToolActivation activation = activationRepository
                .findByEventIdAndToolId(eventId, toolId)
                .orElseGet(() -> {
                    EventToolActivation a = new EventToolActivation();
                    a.setEventId(eventId);
                    a.setToolId(toolId);
                    a.setActivatedBy(activatedBy);
                    return a;
                });
        activation.setActive(true);
        activation.setActivatedBy(activatedBy);
        activation.setActivatedAt(applicationTime.now());
        return activationRepository.save(activation);
    }

    @Transactional
    public void deactivate(UUID eventId, String toolId) {
        activationRepository.findByEventIdAndToolId(eventId, toolId).ifPresent(a -> {
            a.setActive(false);
            activationRepository.save(a);
        });
    }

    public boolean isActive(UUID eventId, String toolId) {
        return activationRepository.findByEventIdAndToolId(eventId, toolId)
                .map(EventToolActivation::isActive)
                .orElse(false);
    }
}
