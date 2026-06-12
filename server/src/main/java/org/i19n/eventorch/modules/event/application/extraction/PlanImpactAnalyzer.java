package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class PlanImpactAnalyzer {

    private final FieldImpactRegistry fieldImpactRegistry;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final EventRepository eventRepository;
    private final PlanningDashboardSnapshotService snapshotService;

    @Transactional(readOnly = true)
    public ImpactPreview analyze(UUID eventId, Map<String, Object> changedFields) {
        Event event = eventRepository.findById(eventId).orElse(null);
        if (event == null || changedFields.isEmpty()) {
            return new ImpactPreview(List.of(), null, null, List.of());
        }

        PlanningDashboardSnapshotResponse snapshot = snapshotService.getByEventId(eventId);
        UUID planId = snapshot.overview() != null ? snapshot.overview().planId() : null;
        if (planId == null) {
            return new ImpactPreview(List.of(), null, null, List.of());
        }

        List<ServiceImpact> serviceImpacts = new ArrayList<>();
        BigDecimal totalBudgetDelta = BigDecimal.ZERO;

        for (Map.Entry<String, Object> entry : changedFields.entrySet()) {
            String fieldPath = entry.getKey();
            Object newValue = entry.getValue();

            FieldImpactRegistry.FieldImpact impact = fieldImpactRegistry.forField(fieldPath);
            if (!impact.hasImpact()) continue;

            List<ServiceRequirement> services =
                serviceRequirementRepository.findByPlanIdAndActiveTrueOrderByCategoryAscServiceNameAsc(planId);

            for (ServiceRequirement service : services) {
                String categoryStr = service.getCategory();
                if (categoryStr == null) continue;
                ServiceCategory category = parseCategory(categoryStr);
                if (category == null) continue;
                if (!impact.affectedCategories().contains(category)) continue;

                ServiceImpact si = computeServiceImpact(
                    event, service, category, fieldPath, newValue, impact.reEvaluationStrategy());
                if (si != null) {
                    serviceImpacts.add(si);
                    if (si.costDelta() != null) {
                        totalBudgetDelta = totalBudgetDelta.add(si.costDelta());
                    }
                }
            }
        }

        BudgetDelta budgetDelta = totalBudgetDelta.compareTo(BigDecimal.ZERO) != 0
            ? new BudgetDelta(totalBudgetDelta, "Estimated cumulative cost impact across affected services")
            : null;

        List<String> blockingServiceIds = serviceImpacts.stream()
            .filter(si -> si.severity() == ImpactSeverity.HIGH)
            .map(ServiceImpact::serviceId)
            .toList();

        int beforeReadiness = snapshot.readiness() != null
            && snapshot.readiness().planning() != null
            ? snapshot.readiness().planning().score() : 0;

        return new ImpactPreview(
            serviceImpacts,
            budgetDelta,
            new ReadinessDelta(beforeReadiness, computeProjectedReadiness(snapshot, serviceImpacts)),
            blockingServiceIds
        );
    }

    private ServiceCategory parseCategory(String categoryStr) {
        try {
            return ServiceCategory.valueOf(categoryStr);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private ServiceImpact computeServiceImpact(
        Event event,
        ServiceRequirement service,
        ServiceCategory category,
        String fieldPath,
        Object newValue,
        String strategy
    ) {
        String serviceName = service.getServiceName() != null
            ? service.getServiceName() : category.name();
        String categoryLabel = formatCategoryLabel(category);

        return switch (fieldPath) {
            case "attendeeCount" -> {
                try {
                    int newCount = coerceInt(newValue);
                    int oldCount = event.getAttendeeCount() != null ? event.getAttendeeCount() : 0;
                    int delta = newCount - oldCount;
                    if (delta == 0) yield null;

                    String whatChanges = switch (category) {
                        case VENUE_AND_SPACE ->
                            "Capacity requirement changes: " + oldCount + " → " + newCount;
                        case CATERING_AND_HOSPITALITY ->
                            "Serving estimate changes: " + oldCount + " → " + newCount;
                        case REGISTRATION_AND_DELEGATE_MANAGEMENT ->
                            "Registration volume estimate changes: " + oldCount + " → " + newCount;
                        case SECURITY_AND_ACCESS_CONTROL ->
                            "Coverage ratio needs re-evaluation for " + newCount + " attendees";
                        case ACCOMMODATION ->
                            "Room block estimate changes: " + oldCount + " → " + newCount;
                        case TRANSPORT_AND_LOGISTICS ->
                            "Transport volume estimate changes: " + oldCount + " → " + newCount;
                        default -> fieldPath + " changed: " + oldCount + " → " + newCount;
                    };

                    ImpactSeverity sev = delta > 100 ? ImpactSeverity.HIGH
                        : delta > 50 ? ImpactSeverity.MEDIUM : ImpactSeverity.LOW;

                    yield new ServiceImpact(
                        service.getId().toString(), serviceName, categoryLabel,
                        whatChanges, sev, strategy, estimateCostDelta(category, delta)
                    );
                } catch (Exception e) {
                    yield null;
                }
            }
            case "planningBudget" -> {
                try {
                    BigDecimal newBudget = coerceBigDecimal(newValue);
                    BigDecimal oldBudget = event.getPlanningBudget() != null
                        ? event.getPlanningBudget() : BigDecimal.ZERO;
                    int comparison = newBudget.compareTo(oldBudget);
                    if (comparison == 0) yield null;

                    ImpactSeverity sev = comparison < 0 ? ImpactSeverity.HIGH : ImpactSeverity.LOW;
                    BigDecimal deltaCost = newBudget.subtract(oldBudget);

                    yield new ServiceImpact(
                        service.getId().toString(), serviceName, categoryLabel,
                        "Budget change requires re-evaluation of " + categoryLabel.toLowerCase()
                            + " procurement decisions",
                        sev, strategy, deltaCost
                    );
                } catch (Exception e) {
                    yield null;
                }
            }
            case "startDate", "endDate" -> new ServiceImpact(
                service.getId().toString(), serviceName, categoryLabel,
                "Date change may require re-scheduling of " + categoryLabel.toLowerCase()
                    + " arrangements",
                ImpactSeverity.MEDIUM, strategy, null
            );
            case "venueName" -> new ServiceImpact(
                service.getId().toString(), serviceName, categoryLabel,
                "Venue change requires re-evaluation of " + categoryLabel.toLowerCase(),
                ImpactSeverity.MEDIUM, strategy, null
            );
            default -> null;
        };
    }

    private int computeProjectedReadiness(
        PlanningDashboardSnapshotResponse snapshot,
        List<ServiceImpact> impacts
    ) {
        if (snapshot.readiness() == null || snapshot.readiness().planning() == null) return 0;
        int current = snapshot.readiness().planning().score();
        int deductions = impacts.stream()
            .mapToInt(i -> switch (i.severity()) {
                case HIGH -> 10;
                case MEDIUM -> 5;
                case LOW -> 2;
            })
            .sum();
        return Math.max(0, current - deductions);
    }

    private BigDecimal estimateCostDelta(ServiceCategory category, int attendeeDelta) {
        if (attendeeDelta <= 0) return BigDecimal.ZERO;
        return switch (category) {
            case CATERING_AND_HOSPITALITY -> BigDecimal.valueOf(attendeeDelta * 50L);
            case VENUE_AND_SPACE -> BigDecimal.valueOf(attendeeDelta * 100L);
            case ACCOMMODATION -> BigDecimal.valueOf(attendeeDelta * 200L);
            case TRANSPORT_AND_LOGISTICS -> BigDecimal.valueOf(attendeeDelta * 30L);
            case SECURITY_AND_ACCESS_CONTROL -> BigDecimal.valueOf(attendeeDelta * 15L);
            default -> BigDecimal.ZERO;
        };
    }

    private String formatCategoryLabel(ServiceCategory category) {
        return category.name().replace('_', ' ').charAt(0)
            + category.name().substring(1).replace('_', ' ').toLowerCase();
    }

    private int coerceInt(Object value) {
        if (value instanceof Integer i) return i;
        if (value instanceof Long l) return l.intValue();
        if (value instanceof Number n) return n.intValue();
        if (value instanceof String s) {
            try { return Integer.parseInt(s.trim()); } catch (NumberFormatException ignored) {}
        }
        throw new IllegalArgumentException("Cannot coerce to int: " + value);
    }

    private BigDecimal coerceBigDecimal(Object value) {
        if (value instanceof BigDecimal bd) return bd;
        if (value instanceof Number n) return new BigDecimal(n.toString());
        if (value instanceof String s) return new BigDecimal(s.trim());
        throw new IllegalArgumentException("Cannot coerce to BigDecimal: " + value);
    }

    public record ImpactPreview(
        List<ServiceImpact> serviceImpacts,
        BudgetDelta budgetDelta,
        ReadinessDelta readinessDelta,
        List<String> blockingServiceIds
    ) {}

    public record ServiceImpact(
        String serviceId,
        String serviceName,
        String serviceCategory,
        String whatChanges,
        ImpactSeverity severity,
        String reEvaluationStrategy,
        BigDecimal costDelta
    ) {}

    public record BudgetDelta(BigDecimal estimatedDelta, String notes) {}

    public record ReadinessDelta(int before, int after) {}

    public enum ImpactSeverity { LOW, MEDIUM, HIGH }
}
