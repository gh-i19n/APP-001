package org.i19n.eventorch.modules.event.planning.application.extraction;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBaselineVersion;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** Compares the live Coordination portfolio with the immutable approved version. */
@Component
@RequiredArgsConstructor
public class ControlBaselineComparator {

    private final ObjectMapper objectMapper;

    public List<ControlExceptionEvaluator.ControlException> compare(
        CommercialBaselineVersion baseline,
        CoordinationCommercialQueryService.Workspace current
    ) {
        if (baseline == null || baseline.getSnapshotJson() == null) return List.of();
        try {
            JsonNode root = objectMapper.readTree(baseline.getSnapshotJson());
            Map<UUID, JsonNode> approved = baselinePackages(root.get("packages"));
            Map<UUID, CoordinationCommercialQueryService.PackageView> live = new HashMap<>();
            current.packages().stream()
                .filter(item -> item.deliveryPackage().getLifecycleStatus()
                    != DeliveryPackageStatus.CANCELLED)
                .forEach(item -> live.put(item.deliveryPackage().getId(), item));

            List<ControlExceptionEvaluator.ControlException> changes = new ArrayList<>();
            for (var entry : approved.entrySet()) {
                UUID packageId = entry.getKey();
                JsonNode approvedView = entry.getValue();
                JsonNode approvedPackage = approvedView.get("deliveryPackage");
                var liveView = live.remove(packageId);
                String packageName = text(approvedPackage, "name", "Delivery package");
                if (liveView == null) {
                    changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
                        "Package removed from approved scope: " + packageName,
                        "The package existed in baseline v" + baseline.getVersionNumber()
                            + " and is no longer active.", "DELIVERY_PACKAGE", packageId, null));
                    continue;
                }
                comparePackage(changes, baseline, approvedView, liveView);
            }
            for (var liveView : live.values()) {
                var deliveryPackage = liveView.deliveryPackage();
                changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
                    "Package added after approval: " + deliveryPackage.getName(),
                    "This package is outside baseline v" + baseline.getVersionNumber() + ".",
                    "DELIVERY_PACKAGE", deliveryPackage.getId(), null));
            }
            return changes;
        } catch (Exception exception) {
            throw new IllegalStateException(
                "The approved Coordination baseline could not be compared with the live plan.",
                exception);
        }
    }

    private void comparePackage(
        List<ControlExceptionEvaluator.ControlException> changes,
        CommercialBaselineVersion baseline,
        JsonNode approvedView,
        CoordinationCommercialQueryService.PackageView liveView
    ) {
        JsonNode approvedPackage = approvedView.get("deliveryPackage");
        var live = liveView.deliveryPackage();
        UUID packageId = live.getId();
        String packageName = live.getName();
        String version = "baseline v" + baseline.getVersionNumber();

        String approvedScope = text(approvedPackage, "scope", "");
        if (!Objects.equals(normalize(approvedScope), normalize(live.getScope()))) {
            changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
                "Scope changed: " + packageName,
                "The package scope differs from " + version + ".",
                "DELIVERY_PACKAGE", packageId, null));
        }

        compareDate(changes, packageId, packageName, "start date",
            date(approvedPackage, "targetStartDate"), live.getTargetStartDate());
        compareDate(changes, packageId, packageName, "end date",
            date(approvedPackage, "targetEndDate"), live.getTargetEndDate());

        UUID approvedOwner = accountableTeamMember(approvedView.get("packageTeam"));
        UUID liveOwner = liveView.packageTeam().stream()
            .filter(PackageTeamMember::isActive)
            .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
            .map(PackageTeamMember::getTeamMemberId)
            .findFirst().orElse(null);
        if (!Objects.equals(approvedOwner, liveOwner)) {
            changes.add(change("OWNERSHIP_CHANGE", ControlExceptionEvaluator.Severity.WARNING,
                "Accountable owner changed: " + packageName,
                "The accountable owner differs from " + version + ". Review the handover and reapprove the plan.",
                "DELIVERY_PACKAGE", packageId, null));
        }

        compareChildScope(changes, packageId, packageName, "service",
            ids(approvedView.get("serviceEngagements")),
            liveView.serviceEngagements().stream().map(item -> item.getId()).collect(java.util.stream.Collectors.toSet()));
        compareChildScope(changes, packageId, packageName, "deliverable",
            ids(approvedView.get("deliverables")),
            liveView.deliverables().stream().map(item -> item.getId()).collect(java.util.stream.Collectors.toSet()));
        compareServices(changes, approvedView.get("serviceEngagements"), liveView);
        compareDeliverables(changes, approvedView.get("deliverables"), liveView);

        BigDecimal approvedForecast = decimal(approvedView.get("commercialPosition"), "forecast");
        BigDecimal liveForecast = liveView.commercialPosition() == null
            ? BigDecimal.ZERO : liveView.commercialPosition().forecast();
        if (approvedForecast.compareTo(liveForecast) != 0) {
            BigDecimal delta = liveForecast.subtract(approvedForecast);
            changes.add(change("COST_CHANGE",
                delta.signum() > 0 ? ControlExceptionEvaluator.Severity.CRITICAL
                    : ControlExceptionEvaluator.Severity.WARNING,
                "Forecast changed: " + packageName,
                "Approved " + approvedForecast.stripTrailingZeros().toPlainString()
                    + "; current " + liveForecast.stripTrailingZeros().toPlainString()
                    + "; change " + signed(delta) + ".",
                "DELIVERY_PACKAGE", packageId, null));
        }
    }

    private void compareServices(
        List<ControlExceptionEvaluator.ControlException> changes,
        JsonNode approvedServices,
        CoordinationCommercialQueryService.PackageView liveView
    ) {
        Map<UUID, JsonNode> approved = nodesById(approvedServices);
        for (var service : liveView.serviceEngagements()) {
            JsonNode before = approved.get(service.getId());
            if (before == null) continue;
            if (!Objects.equals(date(before, "targetDeliveryDate"), service.getTargetDeliveryDate())) {
                changes.add(change("SCHEDULE_CHANGE", ControlExceptionEvaluator.Severity.WARNING,
                    "Service delivery date changed: " + service.getName(),
                    "Approved " + value(date(before, "targetDeliveryDate"))
                        + "; current " + value(service.getTargetDeliveryDate()) + ".",
                    "SERVICE_ENGAGEMENT", service.getId(), service.getId(),
                    service.getTargetDeliveryDate()));
            }
            if (!Objects.equals(normalize(text(before, "brief", "")), normalize(service.getBrief()))) {
                changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
                    "Service brief changed: " + service.getName(),
                    "The provider brief differs from the approved baseline.",
                    "SERVICE_ENGAGEMENT", service.getId(), service.getId(), null));
            }
        }
    }

    private void compareDeliverables(
        List<ControlExceptionEvaluator.ControlException> changes,
        JsonNode approvedDeliverables,
        CoordinationCommercialQueryService.PackageView liveView
    ) {
        Map<UUID, JsonNode> approved = nodesById(approvedDeliverables);
        for (var deliverable : liveView.deliverables()) {
            JsonNode before = approved.get(deliverable.getId());
            if (before == null) continue;
            if (!Objects.equals(date(before, "dueDate"), deliverable.getDueDate())) {
                changes.add(change("SCHEDULE_CHANGE", ControlExceptionEvaluator.Severity.WARNING,
                    "Deliverable date changed: " + deliverable.getName(),
                    "Approved " + value(date(before, "dueDate"))
                        + "; current " + value(deliverable.getDueDate()) + ".",
                    "PACKAGE_DELIVERABLE", deliverable.getId(),
                    liveView.deliveryPackage().getId(), deliverable.getDueDate()));
            }
            if (!Objects.equals(
                uuid(before, "ownerPackageMemberId"), deliverable.getOwnerPackageMemberId())) {
                changes.add(change("OWNERSHIP_CHANGE", ControlExceptionEvaluator.Severity.WARNING,
                    "Deliverable owner changed: " + deliverable.getName(),
                    "The person accountable for preparing this output differs from the approved baseline.",
                    "PACKAGE_DELIVERABLE", deliverable.getId(),
                    liveView.deliveryPackage().getId(), null));
            }
            if (!Objects.equals(
                normalize(text(before, "acceptanceCriteria", "")),
                normalize(deliverable.getAcceptanceCriteria()))) {
                changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
                    "Acceptance criteria changed: " + deliverable.getName(),
                    "The output acceptance criteria differ from the approved baseline.",
                    "PACKAGE_DELIVERABLE", deliverable.getId(),
                    liveView.deliveryPackage().getId(), null));
            }
        }
    }

    private void compareDate(
        List<ControlExceptionEvaluator.ControlException> changes,
        UUID packageId,
        String packageName,
        String label,
        LocalDate approved,
        LocalDate live
    ) {
        if (Objects.equals(approved, live)) return;
        changes.add(change("SCHEDULE_CHANGE",
            approved != null && live != null && live.isAfter(approved)
                ? ControlExceptionEvaluator.Severity.CRITICAL
                : ControlExceptionEvaluator.Severity.WARNING,
            "Package " + label + " changed: " + packageName,
            "Approved " + value(approved) + "; current " + value(live) + ".",
            "DELIVERY_PACKAGE", packageId, live));
    }

    private void compareChildScope(
        List<ControlExceptionEvaluator.ControlException> changes,
        UUID packageId,
        String packageName,
        String label,
        Set<UUID> approved,
        Set<UUID> live
    ) {
        if (approved.equals(live)) return;
        int added = difference(live, approved).size();
        int removed = difference(approved, live).size();
        changes.add(change("SCOPE_CHANGE", ControlExceptionEvaluator.Severity.CRITICAL,
            capitalize(label) + " scope changed: " + packageName,
            added + " added and " + removed + " removed since approval.",
            "DELIVERY_PACKAGE", packageId, null));
    }

    private Map<UUID, JsonNode> baselinePackages(JsonNode packages) {
        Map<UUID, JsonNode> result = new HashMap<>();
        if (packages == null || !packages.isArray()) return result;
        for (JsonNode view : packages) {
            JsonNode deliveryPackage = view.get("deliveryPackage");
            UUID id = uuid(deliveryPackage, "id");
            String status = text(deliveryPackage, "lifecycleStatus", "");
            if (id != null && !"CANCELLED".equals(status)) result.put(id, view);
        }
        return result;
    }

    private Map<UUID, JsonNode> nodesById(JsonNode nodes) {
        Map<UUID, JsonNode> result = new HashMap<>();
        if (nodes == null || !nodes.isArray()) return result;
        for (JsonNode node : nodes) {
            UUID id = uuid(node, "id");
            if (id != null) result.put(id, node);
        }
        return result;
    }

    private UUID accountableTeamMember(JsonNode team) {
        if (team == null || !team.isArray()) return null;
        for (JsonNode member : team) {
            if ("ACCOUNTABLE".equals(text(member, "role", ""))
                && member.get("active") != null && member.get("active").asBoolean()) {
                return uuid(member, "teamMemberId");
            }
        }
        return null;
    }

    private Set<UUID> ids(JsonNode nodes) {
        Set<UUID> ids = new HashSet<>();
        if (nodes == null || !nodes.isArray()) return ids;
        for (JsonNode node : nodes) {
            UUID id = uuid(node, "id");
            if (id != null) ids.add(id);
        }
        return ids;
    }

    private Set<UUID> difference(Set<UUID> left, Set<UUID> right) {
        Set<UUID> result = new HashSet<>(left);
        result.removeAll(right);
        return result;
    }

    private ControlExceptionEvaluator.ControlException change(
        String type,
        ControlExceptionEvaluator.Severity severity,
        String title,
        String detail,
        String entityType,
        UUID entityId,
        LocalDate dueDate
    ) {
        return change(type, severity, title, detail, entityType, entityId, entityId, dueDate);
    }

    private ControlExceptionEvaluator.ControlException change(
        String type,
        ControlExceptionEvaluator.Severity severity,
        String title,
        String detail,
        String entityType,
        UUID entityId,
        UUID routeContextId,
        LocalDate dueDate
    ) {
        return new ControlExceptionEvaluator.ControlException(
            type, severity, title, detail, entityType, entityId, routeContextId, dueDate);
    }

    private String text(JsonNode parent, String field, String fallback) {
        JsonNode value = parent == null ? null : parent.get(field);
        return value == null || value.isNull() ? fallback : value.asString();
    }

    private UUID uuid(JsonNode parent, String field) {
        String value = text(parent, field, "");
        try {
            return value.isBlank() ? null : UUID.fromString(value);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private LocalDate date(JsonNode parent, String field) {
        String value = text(parent, field, "");
        return value.isBlank() ? null : LocalDate.parse(value);
    }

    private BigDecimal decimal(JsonNode parent, String field) {
        String value = text(parent, field, "0");
        return value.isBlank() ? BigDecimal.ZERO : new BigDecimal(value);
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }

    private String signed(BigDecimal value) {
        String amount = value.stripTrailingZeros().toPlainString();
        return value.signum() > 0 ? "+" + amount : amount;
    }

    private String value(LocalDate date) {
        return date == null ? "not set" : date.toString();
    }

    private String capitalize(String value) {
        return Character.toUpperCase(value.charAt(0)) + value.substring(1);
    }
}
