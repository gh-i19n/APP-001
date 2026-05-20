package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

final class EventTypeDefinitionCatalog {

    private EventTypeDefinitionCatalog() {
    }

    static EventTypeDefinition definitionFor(
        EventType eventType,
        PlanComplexity complexity,
        List<PlanServiceTemplate> serviceTemplates,
        List<PlanDependencyTemplate> dependencyTemplates
    ) {
        List<PlanServiceTemplate> requiredServices = serviceTemplates.stream()
            .filter(template -> template.appliesTo(eventType, complexity))
            .toList();
        Set<String> requiredKeys = requiredServices.stream()
            .map(PlanServiceTemplate::getKey)
            .collect(Collectors.toSet());
        List<PlanDependencyTemplate> defaultDependencies = dependencyTemplates.stream()
            .filter(template -> requiredKeys.contains(template.getUpstreamKey()))
            .filter(template -> requiredKeys.contains(template.getDownstreamKey()))
            .toList();

        return switch (eventType) {
            case WEDDING -> definition(
                eventType,
                "Wedding",
                "Guest arrival, reception flow, decor, catering, and closeout need to line up cleanly.",
                250,
                "500000",
                List.of(
                    "Confirm venue readiness before decor, catering, and guest reception work begins.",
                    "Assign and confirm providers for catering, decor, sound, photo, and program direction.",
                    "Set schedules and deliverables before moving accepted services into coordination."
                ),
                requiredServices,
                defaultDependencies
            );
            case CONFERENCE -> definition(
                eventType,
                "Conference",
                "Registration, venue operations, speaker flow, AV, catering, and closeout drive the plan.",
                300,
                "750000",
                List.of(
                    "Confirm venue and power readiness before registration, AV, and room setup.",
                    "Confirm speaker or program coordination before event-day execution.",
                    "Assign providers and add deliverables for every service that needs planner signoff."
                ),
                requiredServices,
                defaultDependencies
            );
            case FESTIVAL -> definition(
                eventType,
                "Festival",
                "Crowd flow, power, security, vendor operations, staging, and closeout need early control.",
                1000,
                "1500000",
                List.of(
                    "Confirm venue layout, power, seating, security, and crowd-management dependencies.",
                    "Treat event-day services as blocked until upstream site-readiness work is confirmed.",
                    "Add schedules and deliverables for providers before locking the coordination plan."
                ),
                requiredServices,
                defaultDependencies
            );
            case PRODUCT_LAUNCH -> definition(
                eventType,
                "Product launch",
                "Venue, registration, AV, program flow, guest experience, and media coverage lead the plan.",
                180,
                "650000",
                List.of(
                    "Confirm venue, power, registration, and program dependencies before launch-day work.",
                    "Keep speaker or MC coordination aligned with sound and presentation readiness.",
                    "Confirm provider schedules and deliverables before handoff to coordination."
                ),
                requiredServices,
                defaultDependencies
            );
            case TRAINING_BOOTCAMP -> definition(
                eventType,
                "Training bootcamp",
                "Registration, venue setup, participant flow, facilitation support, and closeout are central.",
                80,
                "300000",
                List.of(
                    "Confirm venue, seating, registration, and facilitation support before participant arrival.",
                    "Keep catering and program services sequenced after setup readiness.",
                    "Add schedules and deliverables before confirming accepted providers."
                ),
                requiredServices,
                defaultDependencies
            );
            case INTERNAL_OPS -> definition(
                eventType,
                "Internal operations",
                "Team movement, room readiness, program flow, catering, and closeout keep the plan stable.",
                60,
                "250000",
                List.of(
                    "Confirm venue setup and power before internal sessions or program flow starts.",
                    "Assign service owners for catering, seating, program direction, and closeout.",
                    "Confirm schedule and deliverables before locking the plan for coordination."
                ),
                requiredServices,
                defaultDependencies
            );
            case CORPORATE_EVENT -> definition(
                eventType,
                "Corporate event",
                "Venue readiness, guest flow, catering, AV, program direction, and closeout anchor the plan.",
                150,
                "500000",
                List.of(
                    "Confirm venue readiness before dependent catering, AV, decor, and reception work.",
                    "Align speaker, MC, sound, guest reception, and media services before event day.",
                    "Assign providers and add schedules and deliverables before locking coordination."
                ),
                requiredServices,
                defaultDependencies
            );
            case OTHER -> definition(
                eventType,
                "General event",
                "Venue readiness, guest flow, service ownership, dependencies, and closeout anchor the plan.",
                100,
                "300000",
                List.of(
                    "Confirm venue readiness before dependent services begin.",
                    "Assign providers or service owners before confirming planner readiness.",
                    "Add schedules and deliverables before locking coordination."
                ),
                requiredServices,
                defaultDependencies
            );
        };
    }

    private static EventTypeDefinition definition(
        EventType eventType,
        String label,
        String summary,
        Integer defaultAttendeeCount,
        String defaultPlanningBudget,
        List<String> readinessExpectations,
        List<PlanServiceTemplate> requiredServices,
        List<PlanDependencyTemplate> defaultDependencies
    ) {
        return new EventTypeDefinition(
            eventType,
            label,
            summary,
            defaultAttendeeCount,
            new BigDecimal(defaultPlanningBudget),
            readinessExpectations,
            standardServiceReadinessRequirements(),
            requiredServices,
            defaultDependencies
        );
    }

    private static List<ServiceReadinessRequirement> standardServiceReadinessRequirements() {
        return List.of(
            requirement(
                ServiceReadinessRequirementType.PROVIDER_ASSIGNED,
                "Provider assigned",
                "Assign a provider or service owner.",
                "Assign owner"
            ),
            requirement(
                ServiceReadinessRequirementType.SCHEDULE_SET,
                "Schedule set",
                "Set the service schedule.",
                "Set schedule"
            ),
            requirement(
                ServiceReadinessRequirementType.DELIVERABLES_ADDED,
                "Deliverables added",
                "Add at least one deliverable.",
                "Add deliverable"
            ),
            requirement(
                ServiceReadinessRequirementType.DEPENDENCIES_SATISFIED,
                "Dependencies satisfied",
                "Resolve blockers before confirming this service.",
                "Resolve blockers"
            ),
            requirement(
                ServiceReadinessRequirementType.SERVICE_CONFIRMED,
                "Planner confirmed",
                "Confirm this service.",
                "Confirm service"
            )
        );
    }

    private static ServiceReadinessRequirement requirement(
        ServiceReadinessRequirementType type,
        String label,
        String missingMessage,
        String action
    ) {
        return new ServiceReadinessRequirement(type, label, missingMessage, action);
    }
}
