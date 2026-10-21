package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskDecision;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventTeamMemberRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskDecisionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventRiskRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventRiskResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

/** Owns human decisions and the durable event risk register. */
@Service
@RequiredArgsConstructor
public class EventRiskService {

    private final ApplicationTime applicationTime;
    private final CorporateEventPlanRepository plans;
    private final RiskItemRepository risks;
    private final RiskDecisionRepository decisions;
    private final EventTeamMemberRepository teamMembers;
    private final CoordinationCommercialQueryService coordination;
    private final EventPermissions permissions;
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public List<EventRiskResponse> list(String eventId) {
        CorporateEventPlan plan = requirePlan(eventId);
        List<RiskItem> items = risks.findByPlanIdOrderByLikelihoodDescImpactDesc(plan.getId());
        if (items.isEmpty()) return List.of();
        var history = decisions.findByRiskItemIdInOrderByCreatedAtDesc(
                items.stream().map(RiskItem::getId).toList()).stream()
            .collect(Collectors.groupingBy(RiskDecision::getRiskItemId));
        return items.stream().map(item -> EventRiskResponse.from(item,
            history.getOrDefault(item.getId(), List.of()))).toList();
    }

    @Transactional
    public EventRiskResponse create(String eventId, EventRiskRequests.Create request) {
        requireManager(eventId);
        UUID ownerUserId = resolveOwnerUserId(
            eventId, request.ownerUserId(), request.affectedPackageId());
        requireRiskDetails(ownerUserId, request.impact(), request.mitigation(), request.reviewDueDate(), null);
        CorporateEventPlan plan = requirePlan(eventId);
        validateOwnerAndPackage(eventId, ownerUserId, request.affectedPackageId());
        RiskItem item = new RiskItem();
        item.setPlanId(plan.getId());
        item.setRisk(request.risk().trim());
        item.setHeadline(headline(request.headline()));
        item.setLikelihood(request.likelihood());
        item.setImpact(request.impact());
        item.setMitigation(trim(request.mitigation()));
        item.setOwnerUserId(ownerUserId);
        item.setAffectedPackageId(request.affectedPackageId());
        item.setTriggerCondition(trim(request.triggerCondition()));
        item.setReviewDueDate(request.reviewDueDate());
        var coordinationPlan = coordination.getWorkspace(eventId).coordinationPlan();
        item.setPhase(coordinationPlan != null && coordinationPlan.getLatestBaselineVersion() > 0
            ? "CONTROL" : "COORDINATION");
        item.setSourceKind("PLANNER");
        item.setStatus(RiskStatus.ACTIVE);
        risks.saveAndFlush(item);
        record(item, null, RiskStatus.ACTIVE, "Planner recorded this risk.");
        return response(item);
    }

    @Transactional
    public EventRiskResponse update(String eventId, UUID riskId, EventRiskRequests.Update request) {
        requireManager(eventId);
        RiskItem item = requireRisk(eventId, riskId);
        requireVersion(item, request.version());
        requireOpen(item);
        UUID ownerUserId = resolveOwnerUserId(
            eventId, request.ownerUserId(), request.affectedPackageId());
        requireRiskDetails(ownerUserId, request.impact(), request.mitigation(), request.reviewDueDate(), item.getStatus());
        validateOwnerAndPackage(eventId, ownerUserId, request.affectedPackageId());
        String updatedRisk = request.risk().trim();
        String updatedHeadline = request.headline() == null && item.getRisk().equals(updatedRisk)
            ? item.getHeadline() : headline(request.headline());
        item.setRisk(updatedRisk);
        item.setHeadline(updatedHeadline);
        item.setLikelihood(request.likelihood());
        item.setImpact(request.impact());
        item.setMitigation(trim(request.mitigation()));
        item.setOwnerUserId(ownerUserId);
        item.setAffectedPackageId(request.affectedPackageId());
        item.setTriggerCondition(trim(request.triggerCondition()));
        item.setReviewDueDate(request.reviewDueDate());
        risks.saveAndFlush(item);
        return response(item);
    }

    @Transactional
    public EventRiskResponse updateTreatment(String eventId, UUID riskId,
                                            EventRiskRequests.Treatment request) {
        RiskItem item = requireRisk(eventId, riskId);
        boolean eventManager = permissions.canEventAction(eventId, "MANAGE_RISKS");
        boolean assignedOwner = Objects.equals(item.getOwnerUserId(), tenantContext.getUserId())
            && item.getAffectedPackageId() != null
            && permissions.canPackageAction(eventId, item.getAffectedPackageId(),
                "MANAGE_ASSIGNED_DELIVERY");
        if (!eventManager && !assignedOwner) throw new AccessDeniedException("Risk treatment is not assigned to you.");
        requireVersion(item, request.version());
        requireOpen(item);
        if ((item.getStatus() == RiskStatus.MONITORING || item.getStatus() == RiskStatus.ACCEPTED)
            && request.reviewDueDate() == null) {
            throw new IllegalArgumentException("Monitoring or accepting a risk needs a next review date.");
        }
        item.setMitigation(request.mitigation().trim());
        item.setTriggerCondition(trim(request.triggerCondition()));
        item.setReviewDueDate(request.reviewDueDate());
        if (item.getStatus() == RiskStatus.ACTIVE) {
            RiskStatus previous = item.getStatus();
            item.setStatus(RiskStatus.TREATING);
            record(item, previous, item.getStatus(), "Treatment started.");
        }
        risks.saveAndFlush(item);
        return response(item);
    }

    @Transactional
    public EventRiskResponse decide(String eventId, UUID riskId, EventRiskRequests.Decision request) {
        requireManager(eventId);
        if (request.status() == RiskStatus.ACCEPTED
            && !permissions.canEventAction(eventId, "APPROVE_PLAN")) {
            throw new AccessDeniedException("Only the Lead Planner can accept residual risk.");
        }
        RiskItem item = requireRisk(eventId, riskId);
        requireVersion(item, request.version());
        RiskStatus previous = item.getStatus();
        if (!allowed(previous, request.status())) {
            throw new IllegalStateException("This risk cannot move from " + previous + " to " + request.status() + ".");
        }
        if (request.status() != RiskStatus.DISMISSED && request.status() != RiskStatus.CLOSED
            && item.getOwnerUserId() == null) {
            UUID packageLeadUserId = resolveOwnerUserId(
                eventId, null, item.getAffectedPackageId());
            if (packageLeadUserId == null) {
                throw new IllegalArgumentException(
                    "Assign an accountable owner before advancing this risk.");
            }
            item.setOwnerUserId(packageLeadUserId);
        }
        if (request.status() == RiskStatus.ACTIVE
            && (item.getImpact() == Priority.HIGH || item.getImpact() == Priority.CRITICAL)
            && (item.getMitigation() == null || item.getMitigation().isBlank())) {
            throw new IllegalArgumentException("Add a treatment before adding or reopening a high-impact risk.");
        }
        if (request.status() == RiskStatus.MONITORING &&
            (item.getMitigation() == null || item.getMitigation().isBlank()
                || item.getReviewDueDate() == null)) {
            throw new IllegalArgumentException("Monitoring needs a treatment and next review date.");
        }
        if (request.status() == RiskStatus.ACCEPTED && (item.getReviewDueDate() == null
            || item.getMitigation() == null || item.getMitigation().isBlank())) {
            throw new IllegalArgumentException("Accepted residual risk needs treatment and a next review date.");
        }
        item.setStatus(request.status());
        item.setDecisionReason(request.reason().trim());
        risks.saveAndFlush(item);
        record(item, previous, item.getStatus(), request.reason().trim());
        return response(item);
    }

    private boolean allowed(RiskStatus from, RiskStatus to) {
        if (from == to) return false;
        return switch (from) {
            case CANDIDATE -> EnumSet.of(RiskStatus.ACTIVE, RiskStatus.DISMISSED).contains(to);
            case ACTIVE, TREATING, MONITORING, ESCALATED -> EnumSet.of(
                RiskStatus.TREATING, RiskStatus.MONITORING, RiskStatus.ESCALATED,
                RiskStatus.REALIZED, RiskStatus.ACCEPTED, RiskStatus.CLOSED).contains(to);
            case REALIZED -> to == RiskStatus.CLOSED;
            case ACCEPTED -> to == RiskStatus.ACTIVE || to == RiskStatus.CLOSED;
            case CLOSED, DISMISSED -> to == RiskStatus.ACTIVE;
        };
    }

    private void requireOpen(RiskItem item) {
        if (item.getStatus() == RiskStatus.CLOSED || item.getStatus() == RiskStatus.DISMISSED)
            throw new IllegalStateException("Reopen this risk before editing it.");
    }

    private void requireVersion(RiskItem item, Long version) {
        if (version == null || item.getVersion() != version)
            throw new IllegalStateException("Risk changed since you opened it. Reload and review the latest version.");
    }

    private void validateOwnerAndPackage(String eventId, UUID ownerUserId, UUID packageId) {
        var workspace = coordination.getWorkspace(eventId);
        if (packageId != null && workspace.packages().stream()
            .noneMatch(view -> packageId.equals(view.deliveryPackage().getId()))) {
            throw new IllegalArgumentException("Affected package is not in this event.");
        }
        if (ownerUserId != null && teamMembers.findByUserIdAndEventId(ownerUserId,
            workspace.eventId()).isEmpty()) {
            throw new IllegalArgumentException("Risk owner must belong to this event team.");
        }
    }

    /** Defaults package-linked risks to that package's accountable lead. */
    private UUID resolveOwnerUserId(String eventId, UUID requestedOwnerUserId, UUID packageId) {
        if (requestedOwnerUserId != null || packageId == null) return requestedOwnerUserId;

        var workspace = coordination.getWorkspace(eventId);
        return workspace.packages().stream()
            .filter(view -> packageId.equals(view.deliveryPackage().getId()))
            .flatMap(view -> view.packageTeam().stream())
            .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
            .findFirst()
            .flatMap(lead -> teamMembers.findByIdAndEventId(
                lead.getTeamMemberId(), workspace.eventId()))
            .map(member -> member.getUserId())
            .orElse(null);
    }

    private void requireRiskDetails(UUID ownerUserId, Priority impact, String mitigation,
                                    LocalDate reviewDueDate, RiskStatus status) {
        if (ownerUserId == null)
            throw new IllegalArgumentException("Assign an accountable owner before saving this risk.");
        if ((impact == Priority.HIGH || impact == Priority.CRITICAL)
            && (mitigation == null || mitigation.isBlank())) {
            throw new IllegalArgumentException("Add a treatment for high or critical impact risks.");
        }
        if ((status == RiskStatus.MONITORING || status == RiskStatus.ACCEPTED)
            && (mitigation == null || mitigation.isBlank() || reviewDueDate == null)) {
            throw new IllegalArgumentException("Monitoring or accepting a risk needs a treatment and next review date.");
        }
    }

    private CorporateEventPlan requirePlan(String eventId) {
        UUID id = coordination.getWorkspace(eventId).eventId();
        return plans.findFirstByEventIdOrderByCreatedAtDesc(id)
            .orElseThrow(() -> new NoSuchElementException("This event has no planning record yet."));
    }

    private RiskItem requireRisk(String eventId, UUID riskId) {
        CorporateEventPlan plan = requirePlan(eventId);
        return risks.findByIdAndPlanId(riskId, plan.getId())
            .orElseThrow(() -> new NoSuchElementException("Risk not found in this event."));
    }

    private void requireManager(String eventId) {
        if (!permissions.canEventAction(eventId, "MANAGE_RISKS"))
            throw new AccessDeniedException("You cannot manage event risks.");
    }

    private void record(RiskItem risk, RiskStatus from, RiskStatus to, String reason) {
        RiskDecision decision = new RiskDecision();
        decision.setId(UUID.randomUUID());
        decision.setRiskItemId(risk.getId());
        decision.setActorUserId(tenantContext.getUserId());
        decision.setFromStatus(from);
        decision.setToStatus(to);
        decision.setReason(reason);
        decision.setCreatedAt(applicationTime.now());
        decisions.save(decision);
    }

    private EventRiskResponse response(RiskItem item) {
        return EventRiskResponse.from(item,
            decisions.findByRiskItemIdOrderByCreatedAtDesc(item.getId()));
    }

    private String trim(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String headline(String preferred) {
        if (preferred == null || preferred.isBlank()) return null;
        String cleaned = RiskHeadlinePolicy.clean(preferred);
        if (cleaned == null)
            throw new IllegalArgumentException("Keep the risk headline to 12 words or fewer.");
        return cleaned;
    }
}
