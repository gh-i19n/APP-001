package org.i19n.eventorch.modules.event.planning.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ProgressCalculator;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
@Slf4j
public class PlanImpactAnalyzer {

    private final FieldImpactRegistry fieldImpactRegistry;
    private final ProgressCalculator progressCalculator;

    public ImpactPreview analyze(
        Event event,
        List<ServiceRequirement> services,
        int currentReadiness,
        Map<String, Object> changedFields
    ) {
        if (event == null || changedFields.isEmpty()) return ImpactPreview.empty();

        List<ServiceImpact> serviceImpacts = new ArrayList<>();
        BigDecimal totalBudgetDelta = BigDecimal.ZERO;

        for (Map.Entry<String, Object> entry : changedFields.entrySet()) {
            String fieldPath = entry.getKey();
            Object newValue = entry.getValue();

            FieldImpactRegistry.FieldImpact impact = fieldImpactRegistry.forField(fieldPath);
            log.debug("[PlanImpactAnalyzer.analyze] field={} hasImpact={} affectedCategories={}",
                fieldPath, impact.hasImpact(), impact.affectedCategories());
            if (!impact.hasImpact()) continue;

            for (ServiceRequirement service : services) {
                String categoryStr = service.getCategory();
                if (categoryStr == null) continue;
                ServiceCategory category = parseCategory(categoryStr);
                if (category == null || !impact.affectedCategories().contains(category)) continue;

                ServiceImpact si = computeServiceImpact(
                    event, service, category, fieldPath, newValue, impact.reEvaluationStrategy());
                if (si != null) {
                    serviceImpacts.add(si);
                    if (si.costDelta() != null) totalBudgetDelta = totalBudgetDelta.add(si.costDelta());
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

        return new ImpactPreview(
            serviceImpacts,
            budgetDelta,
            new ReadinessDelta(currentReadiness, computeProjectedReadiness(services, serviceImpacts, currentReadiness)),
            blockingServiceIds
        );
    }

    public ImpactPreview analyzeBlastRadiusForIssue(
        PlanningIssue issue,
        List<ServiceRequirement> services,
        int currentReadiness
    ) {
        if (issue == null) return ImpactPreview.empty();

        Set<ServiceCategory> affectedCategories;
        if (issue.getFieldPath() != null) {
            FieldImpactRegistry.FieldImpact impact = fieldImpactRegistry.forField(issue.getFieldPath());
            affectedCategories = impact.hasImpact() ? impact.affectedCategories() : Set.of();
        } else {
            affectedCategories = Set.of();
        }

        ImpactSeverity baseSeverity = mapIssueSeverity(issue.getSeverity());
        String blastDesc = truncateQuestion(issue.getQuestion(), 80);

        List<ServiceImpact> serviceImpacts = services.stream()
            .filter(s -> {
                if (affectedCategories.isEmpty()) return true;
                ServiceCategory cat = parseCategory(s.getCategory());
                return cat != null && affectedCategories.contains(cat);
            })
            .map(s -> {
                ServiceCategory cat = parseCategory(s.getCategory());
                String categoryLabel = cat != null ? formatCategoryLabel(cat)
                    : (s.getCategory() != null ? s.getCategory() : "Service");
                String name = s.getServiceName() != null ? s.getServiceName() : categoryLabel;
                return new ServiceImpact(
                    s.getId().toString(), name, categoryLabel,
                    "Unresolved: " + blastDesc, baseSeverity, "MANUAL_REVIEW_REQUIRED", null
                );
            })
            .toList();

        List<String> blockingIds = serviceImpacts.stream()
            .filter(si -> si.severity() == ImpactSeverity.HIGH)
            .map(ServiceImpact::serviceId)
            .toList();

        return new ImpactPreview(
            serviceImpacts,
            null,
            new ReadinessDelta(currentReadiness, computeProjectedReadiness(services, serviceImpacts, currentReadiness)),
            blockingIds
        );
    }

    /**
     * Projects where plan readiness would land if the flagged services were
     * knocked back to NEEDS_REVIEW.
     *
     * <p>Delegates to {@link ProgressCalculator} rather than approximating the
     * average locally — a parallel formula here would silently drift from the
     * canonical one the dashboard reports.
     */
    private int computeProjectedReadiness(
        List<ServiceRequirement> services,
        List<ServiceImpact> impacts,
        int currentReadiness
    ) {
        if (services == null || services.isEmpty()) return currentReadiness;

        Set<UUID> highIds = impacts.stream()
            .filter(i -> i.severity() == ImpactSeverity.HIGH)
            .map(i -> {
                try { return UUID.fromString(i.serviceId()); }
                catch (IllegalArgumentException ignored) { return null; }
            })
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());

        if (highIds.isEmpty()) {
            Integer prog = progressCalculator.planProgress(services);
            return prog != null ? prog : currentReadiness;
        }

        Map<UUID, ServiceRequirementStatus> overrides = highIds.stream()
            .collect(Collectors.toMap(id -> id, id -> ServiceRequirementStatus.NEEDS_REVIEW));

        Integer projected = progressCalculator.planProgressWithStatusOverrides(services, overrides);
        return projected != null ? projected : currentReadiness;
    }

    private ServiceImpact computeServiceImpact(
        Event event, ServiceRequirement service, ServiceCategory category,
        String fieldPath, Object newValue, String strategy
    ) {
        String serviceName = service.getServiceName() != null ? service.getServiceName() : category.name();
        String categoryLabel = formatCategoryLabel(category);

        return switch (fieldPath) {
            case "attendeeCount" -> {
                try {
                    int newCount = coerceInt(newValue);
                    int oldCount = event.getAttendeeCount() != null ? event.getAttendeeCount() : 0;
                    int delta = newCount - oldCount;
                    if (delta == 0) yield null;

                    String whatChanges = switch (category) {
                        case VENUE_AND_SPACE -> "Capacity requirement changes: " + oldCount + " → " + newCount;
                        case CATERING_AND_HOSPITALITY -> "Serving estimate changes: " + oldCount + " → " + newCount;
                        case REGISTRATION_AND_DELEGATE_MANAGEMENT -> "Registration volume estimate changes: " + oldCount + " → " + newCount;
                        case SECURITY_AND_ACCESS_CONTROL -> "Coverage ratio needs re-evaluation for " + newCount + " attendees";
                        case ACCOMMODATION -> "Room block estimate changes: " + oldCount + " → " + newCount;
                        case TRANSPORT_AND_LOGISTICS -> "Transport volume estimate changes: " + oldCount + " → " + newCount;
                        default -> fieldPath + " changed: " + oldCount + " → " + newCount;
                    };

                    ImpactSeverity sev = delta > 100 ? ImpactSeverity.HIGH : delta > 50 ? ImpactSeverity.MEDIUM : ImpactSeverity.LOW;
                    yield new ServiceImpact(service.getId().toString(), serviceName, categoryLabel, whatChanges, sev, strategy, estimateCostDelta(category, delta));
                } catch (Exception e) { yield null; }
            }
            case "planningBudget" -> {
                try {
                    BigDecimal newBudget = coerceBigDecimal(newValue);
                    BigDecimal oldBudget = event.getPlanningBudget() != null ? event.getPlanningBudget() : BigDecimal.ZERO;
                    int comparison = newBudget.compareTo(oldBudget);
                    if (comparison == 0) yield null;
                    ImpactSeverity sev = comparison < 0 ? ImpactSeverity.HIGH : ImpactSeverity.LOW;
                    yield new ServiceImpact(service.getId().toString(), serviceName, categoryLabel,
                        "Budget change requires re-evaluation of " + categoryLabel.toLowerCase() + " procurement decisions",
                        sev, strategy, newBudget.subtract(oldBudget));
                } catch (Exception e) { yield null; }
            }
            case "startDate", "endDate" -> new ServiceImpact(service.getId().toString(), serviceName, categoryLabel,
                "Date change may require re-scheduling of " + categoryLabel.toLowerCase() + " arrangements",
                ImpactSeverity.MEDIUM, strategy, null);
            case "venueName" -> new ServiceImpact(service.getId().toString(), serviceName, categoryLabel,
                "Venue change requires re-evaluation of " + categoryLabel.toLowerCase(),
                ImpactSeverity.MEDIUM, strategy, null);
            default -> null;
        };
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

    private ServiceCategory parseCategory(String categoryStr) {
        try { return ServiceCategory.valueOf(categoryStr); }
        catch (IllegalArgumentException e) { return null; }
    }

    private String formatCategoryLabel(ServiceCategory category) {
        String name = category.name().replace('_', ' ');
        return Character.toUpperCase(name.charAt(0)) + name.substring(1).toLowerCase();
    }

    private ImpactSeverity mapIssueSeverity(PlanningIssue.PlanningIssueSeverity severity) {
        if (severity == null) return ImpactSeverity.MEDIUM;
        return switch (severity) {
            case CRITICAL, HIGH -> ImpactSeverity.HIGH;
            case LOW -> ImpactSeverity.LOW;
            default -> ImpactSeverity.MEDIUM;
        };
    }

    private String truncateQuestion(String q, int max) {
        if (q == null) return "question";
        return q.length() <= max ? q : q.substring(0, max - 1) + "…";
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
    ) {
        public static ImpactPreview empty() {
            return new ImpactPreview(List.of(), null, null, List.of());
        }
    }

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
