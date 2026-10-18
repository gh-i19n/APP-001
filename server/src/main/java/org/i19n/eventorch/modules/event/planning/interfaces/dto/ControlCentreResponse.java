package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.ControlCentreService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ControlCentreResponse(
    List<ControlExceptionItem> exceptions,
    int criticalCount,
    int warningCount,
    FinancialSummary financials,
    BaselineSummary baseline,
    List<SupplierAssuranceItem> supplierServices,
    boolean eventTimezoneConfigured
) {
    public record ControlExceptionItem(
        String type,
        String severity,
        String title,
        String detail,
        String entityType,
        UUID entityId,
        UUID serviceId,
        LocalDate dueDate,
        String route,
        boolean reapprovalRequired
    ) {}

    public record BaselineSummary(
        int version,
        UUID approverId,
        String approverName,
        Instant approvedAt,
        int acceptedExceptionCount
    ) {}

    public record FinancialSummary(
        BigDecimal allocatedTotal,
        BigDecimal committedTotal,
        BigDecimal variance,
        String currency
    ) {}

    public record SupplierAssuranceItem(
        UUID serviceEngagementId,
        UUID deliveryPackageId,
        String packageName,
        String serviceName,
        LocalDate targetDeliveryDate,
        LocalDate responseDeadline,
        UUID rfpId,
        String rfpStatus,
        String statusLabel,
        boolean complete,
        String route
    ) {}

    public static ControlCentreResponse from(ControlCentreService.ControlCentreData data) {
        List<ControlExceptionItem> items = data.report().exceptions().stream()
            .map(e -> new ControlExceptionItem(
                e.type(),
                e.severity().name(),
                e.title(),
                e.detail(),
                e.entityType(),
                e.entityId(),
                e.serviceId(),
                e.dueDate(),
                route(data.eventSlug(), e),
                requiresReapproval(e.type())
            ))
            .toList();
        ControlExceptionEvaluator.FinancialTotals totals = data.financials();
        return new ControlCentreResponse(
            items,
            data.report().criticalCount(),
            data.report().warningCount(),
            new FinancialSummary(
                totals.allocatedTotal(),
                totals.committedTotal(),
                totals.variance(),
                totals.currency()
            ),
            data.baseline() == null ? null : new BaselineSummary(
                data.baseline().version(),
                data.baseline().approverId(),
                data.baseline().approverName(),
                data.baseline().approvedAt(),
                data.baseline().acceptedExceptionCount()
            ),
            data.supplierServices().stream()
                .map(item -> new SupplierAssuranceItem(
                    item.serviceEngagementId(),
                    item.deliveryPackageId(),
                    item.packageName(),
                    item.serviceName(),
                    item.targetDeliveryDate(),
                    item.responseDeadline(),
                    item.rfpId(),
                    item.rfpStatus(),
                    item.statusLabel(),
                    item.complete(),
                    "/events/" + data.eventSlug() + "/coordination/packages/"
                        + item.deliveryPackageId() + "?tab=delivery"
                ))
                .toList(),
            data.eventTimezoneConfigured()
        );
    }

    private static String route(
        String eventSlug,
        ControlExceptionEvaluator.ControlException exception
    ) {
        String root = "/events/" + eventSlug;
        if ("PACKAGE_TASK".equals(exception.entityType())
            || "PACKAGE_DELIVERABLE".equals(exception.entityType())) {
            return root + "/coordination/packages/" + exception.serviceId() + "?tab=outputs";
        }
        if ("DELIVERY_PACKAGE".equals(exception.entityType())) {
            return root + "/coordination/packages/" + exception.entityId();
        }
        if ("SERVICE_ENGAGEMENT".equals(exception.entityType())) {
            if (exception.type().startsWith("SUPPLIER_")) {
                return root + "/coordination/packages/" + exception.serviceId()
                    + "?tab=delivery";
            }
            return root + "/coordination/services/" + exception.serviceId();
        }
        if ("TASK".equals(exception.entityType())) {
            return root + "/my-work?taskId=" + exception.entityId();
        }
        if ("APPROVAL".equals(exception.entityType())) {
            return root + "/control/approvals?approvalId=" + exception.entityId();
        }
        if ("BUDGET".equals(exception.entityType())) {
            return root + "/budget";
        }
        if ("RISK_ITEM".equals(exception.entityType())) {
            return root + "/control/risks";
        }
        return root + "/control/centre";
    }

    private static boolean requiresReapproval(String type) {
        return "SCOPE_CHANGE".equals(type)
            || "SCHEDULE_CHANGE".equals(type)
            || "COST_CHANGE".equals(type)
            || "OWNERSHIP_CHANGE".equals(type)
            || "BUDGET_VARIANCE".equals(type);
    }
}
