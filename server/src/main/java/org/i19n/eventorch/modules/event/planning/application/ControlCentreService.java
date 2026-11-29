package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlExceptionEvaluator;
import org.i19n.eventorch.modules.event.planning.application.extraction.ControlBaselineComparator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Control Centre read model: loads the event's planning aggregates and the
 * canonical financial snapshot, then delegates exception detection to the
 * ControlExceptionEvaluator after the Coordination baseline exists.
 */
@Service
@RequiredArgsConstructor
public class ControlCentreService {

    private final EventService eventService;
    private final TaskPort taskPort;
    private final ApprovalService approvalService;
    private final ControlExceptionEvaluator exceptionEvaluator;
    private final ControlBaselineComparator baselineComparator;
    private final CoordinationCommercialQueryService coordinationQueryService;
    private final CoordinationCommercialPort commercialPort;
    private final EventTeamMemberPort teamMemberPort;
    private final ProcurementPort procurementPort;
    private final CorporateEventPlanRepository plans;
    private final RiskItemRepository risks;
    private final ApplicationTime applicationTime;

    public record ControlCentreData(
        ControlExceptionEvaluator.ControlExceptionReport report,
        ControlExceptionEvaluator.FinancialTotals financials,
        String eventSlug,
        BaselineAudit baseline,
        List<SupplierAssurance> supplierServices,
        boolean eventTimezoneConfigured
    ) {}

    /** Current RFP and award assurance for one external package service. */
    public record SupplierAssurance(
        UUID serviceEngagementId,
        UUID deliveryPackageId,
        String packageName,
        String serviceName,
        LocalDate targetDeliveryDate,
        LocalDate responseDeadline,
        UUID rfpId,
        String rfpStatus,
        String statusLabel,
        boolean complete
    ) {}

    public record BaselineAudit(
        int version,
        UUID approverId,
        String approverName,
        Instant approvedAt,
        int acceptedExceptionCount
    ) {}

    @Transactional(readOnly = true)
    public ControlCentreData getControlCentre(String idOrSlug) {
        Event event = eventService.findEventByIdOrSlug(idOrSlug);
        LocalDate eventToday = applicationTime.todayForEventIfKnown(event).orElse(null);
        CoordinationCommercialQueryService.Workspace coordination =
            coordinationQueryService.getWorkspace(idOrSlug);
        var position = coordination.commercialPosition();
        ControlExceptionEvaluator.FinancialTotals totals =
            new ControlExceptionEvaluator.FinancialTotals(
                position == null ? java.math.BigDecimal.ZERO : position.allocated(),
                position == null ? java.math.BigDecimal.ZERO : position.committed(),
                position == null ? java.math.BigDecimal.ZERO : position.variance(),
                coordination.commercialBudget() == null
                    ? null
                    : coordination.commercialBudget().getCurrency()
            );

        var latestBaseline = coordination.coordinationPlan() == null
            ? java.util.Optional.<org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBaselineVersion>empty()
            : commercialPort.findLatestBaselineVersionByPlanId(
                coordination.coordinationPlan().getId());
        if (latestBaseline.isEmpty()) {
            return new ControlCentreData(
                exceptionEvaluator.report(List.of()), totals,
                coordination.eventSlug(), null, List.of(), eventToday != null);
        }
        List<Task> adHocItems = taskPort.findByOrganizationIdAndEventIdAndContextType(
            event.getOrganizationId(),
            event.getId(),
            EventCollaborationService.AD_HOC
        );
        List<ProcurementRfp> activeRfps = procurementPort.findActiveRfpsByEventId(event.getId());
        List<SupplierAssurance> supplierServices = supplierAssurance(
            coordination, activeRfps);
        ControlExceptionEvaluator.ControlExceptionReport liveReport = exceptionEvaluator.evaluate(
            eventToday,
            coordination.packages().stream()
                .map(CoordinationCommercialQueryService.PackageView::deliveryPackage)
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.serviceEngagements().stream())
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.deliverables().stream())
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.tasks().stream())
                .toList(),
            coordination.packages().stream()
                .flatMap(item -> item.decisions().stream())
                .toList(),
            adHocItems,
            approvalService.listByEvent(event.getId()),
            totals
        );
        List<ControlExceptionEvaluator.ControlException> allExceptions =
            new ArrayList<>(liveReport.exceptions());
        supplierServices.stream()
            .filter(item -> !item.complete()
                && item.rfpId() != null
                && item.responseDeadline() != null
                && eventToday != null
                && item.responseDeadline().isBefore(eventToday))
            .map(item -> new ControlExceptionEvaluator.ControlException(
                "SUPPLIER_RFP_OVERDUE",
                ControlExceptionEvaluator.Severity.CRITICAL,
                "Supplier appointment overdue: " + item.serviceName(),
                item.packageName() + " · " + item.statusLabel(),
                "SERVICE_ENGAGEMENT",
                item.serviceEngagementId(),
                item.deliveryPackageId(),
                item.responseDeadline()
            ))
            .forEach(allExceptions::add);
        latestBaseline.ifPresent(baseline ->
            allExceptions.addAll(baselineComparator.compare(baseline, coordination)));
        plans.findFirstByEventIdOrderByCreatedAtDesc(event.getId()).ifPresent(plan ->
            risks.findByPlanIdOrderByLikelihoodDescImpactDesc(plan.getId()).stream()
                .filter(risk -> risk.getStatus() == RiskStatus.ESCALATED
                    || risk.getStatus() == RiskStatus.REALIZED
                    || (risk.getStatus() != RiskStatus.CANDIDATE
                        && risk.getStatus() != RiskStatus.DISMISSED
                        && risk.getStatus() != RiskStatus.CLOSED
                        && risk.getReviewDueDate() != null
                        && eventToday != null
                        && risk.getReviewDueDate().isBefore(eventToday)))
                .map(risk -> new ControlExceptionEvaluator.ControlException(
                    risk.getStatus() == RiskStatus.REALIZED ? "RISK_REALIZED"
                        : risk.getStatus() == RiskStatus.ESCALATED ? "RISK_ESCALATED" : "RISK_REVIEW_OVERDUE",
                    risk.getStatus() == RiskStatus.REALIZED || risk.getStatus() == RiskStatus.ESCALATED
                        ? ControlExceptionEvaluator.Severity.CRITICAL
                        : ControlExceptionEvaluator.Severity.WARNING,
                    risk.getRisk(),
                    risk.getStatus() == RiskStatus.REALIZED ? "Risk has occurred. Review the response and owner."
                        : risk.getStatus() == RiskStatus.ESCALATED ? "Escalated risk needs a planner decision."
                        : "Risk review is overdue.",
                    "RISK_ITEM", risk.getId(), risk.getAffectedPackageId(), risk.getReviewDueDate()))
                .forEach(allExceptions::add));
        ControlExceptionEvaluator.ControlExceptionReport report =
            exceptionEvaluator.report(allExceptions);
        BaselineAudit baselineAudit = latestBaseline.map(baseline -> new BaselineAudit(
            baseline.getVersionNumber(),
            baseline.getBaselinedBy(),
            teamMemberPort.findTeamMemberByUserIdAndEventId(
                    baseline.getBaselinedBy(), event.getId())
                .map(member -> member.getName())
                .orElse("Recorded planner"),
            baseline.getBaselinedAt(),
            0
        )).orElse(null);
        return new ControlCentreData(
            report, totals, coordination.eventSlug(), baselineAudit, supplierServices,
            eventToday != null);
    }

    /** Keeps procurement assurance independent from package-planning readiness. */
    private List<SupplierAssurance> supplierAssurance(
        CoordinationCommercialQueryService.Workspace coordination,
        List<ProcurementRfp> activeRfps
    ) {
        Map<UUID, ProcurementRfp> rfpByService = activeRfps.stream()
            .collect(Collectors.toMap(
                ProcurementRfp::getServiceEngagementId,
                Function.identity(),
                (first, second) -> second));
        return coordination.packages().stream()
            .flatMap(packageView -> packageView.serviceEngagements().stream()
                .filter(service -> service.getLifecycleStatus() != ServiceEngagementStatus.CANCELLED)
                .map(service -> supplierAssurance(
                    packageView.deliveryPackage().getId(),
                    packageView.deliveryPackage().getName(),
                    service,
                    rfpByService.get(service.getId()),
                    coordination.ledgerEntries())))
            .toList();
    }

    private SupplierAssurance supplierAssurance(
        UUID packageId,
        String packageName,
        ServiceEngagement service,
        ProcurementRfp rfp,
        List<CommercialLedgerEntry> ledgerEntries
    ) {
        boolean commitmentRecorded = ledgerEntries.stream()
            .filter(entry -> service.getId().equals(entry.getServiceEngagementId()))
            .anyMatch(entry -> entry.getEntryType() == CommercialLedgerEntryType.COMMITMENT
                && (entry.getStatus() == CommercialLedgerStatus.APPROVED
                    || entry.getStatus() == CommercialLedgerStatus.POSTED));
        boolean directBookingSecured =
            service.getSourcingRoute() == ServiceSourcingRoute.DIRECT_BOOKING
            && service.getDirectBookingAgreementDocumentId() != null
            && commitmentRecorded;
        boolean awardRecorded = rfp != null
            && (rfp.getStatus() == ProcurementRfpStatus.AWARDED
                || rfp.getStatus() == ProcurementRfpStatus.CLOSED)
            && service.getProviderId() != null
            && commitmentRecorded;
        String statusLabel;
        if (directBookingSecured) {
            statusLabel = "Direct booking confirmed and committed";
        } else if (service.getSourcingRoute() == ServiceSourcingRoute.DIRECT_BOOKING) {
            statusLabel = switch (service.getDirectBookingStatus()) {
                case PENDING_APPROVAL -> "Direct booking awaiting approval";
                case REJECTED -> "Direct booking needs revision";
                case APPROVED -> "Direct booking approved · agreement needed";
                case NONE -> service.getFulfilmentReference() != null
                    ? "Historical booking · agreement file missing"
                    : "Direct booking not submitted";
            };
        } else if (service.getSourcingRoute() == ServiceSourcingRoute.OTHER_ARRANGEMENT) {
            statusLabel = service.getFulfilmentReference() == null
                ? "Arrangement not confirmed" : "Arrangement confirmed";
        } else if (awardRecorded) {
            statusLabel = "Supplier awarded and committed";
        } else if (rfp == null) {
            statusLabel = "RFP not started";
        } else if (rfp.getStatus() == ProcurementRfpStatus.DRAFT) {
            statusLabel = "RFP draft";
        } else if (rfp.getStatus() == ProcurementRfpStatus.RECOMMENDED) {
            statusLabel = "Award approval pending";
        } else if (rfp.getStatus() == ProcurementRfpStatus.AWARDED
            || rfp.getStatus() == ProcurementRfpStatus.CLOSED) {
            statusLabel = "Award commitment missing";
        } else {
            statusLabel = "RFP " + rfp.getStatus().name().toLowerCase().replace('_', ' ');
        }
        return new SupplierAssurance(
            service.getId(),
            packageId,
            packageName,
            service.getName(),
            service.getTargetDeliveryDate(),
            rfp == null ? null : rfp.getResponseDeadline(),
            rfp == null ? null : rfp.getId(),
            rfp == null ? null : rfp.getStatus().name(),
            statusLabel,
            awardRecorded || directBookingSecured
        );
    }
}
