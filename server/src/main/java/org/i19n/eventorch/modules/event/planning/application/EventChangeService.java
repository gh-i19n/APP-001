package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.EventImpactService.ImpactContext;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanImpactAnalyzer;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanPatchRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventChangeService {

    private final ApplicationTime applicationTime;

    private final EventRepository eventRepository;
    private final ServiceRequirementRepository serviceRequirementRepository;
    private final PlanPatchRepository planPatchRepository;
    private final PlanningDashboardSnapshotService dashboardSnapshotService;
    private final EventImpactService eventImpactService;
    private final PlanImpactAnalyzer planImpactAnalyzer;
    private final BriefUnderstandingService briefUnderstandingService;
    private final ConceptBaselineService conceptBaselineService;

    @Transactional
    public PlanningDashboardSnapshotResponse applyChanges(UUID eventId, Map<String, Object> changedFields) {
        conceptBaselineService.requireEditableEvent(eventId);
        Event event = eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));
        if (event.isConceptLocked()) {
            throw new InvalidTransitionException(
                "The concept is client-approved and locked. Reopen it for amendment to make changes.");
        }
        if (event.isGraphLocked() && changedFields.keySet().stream().anyMatch(
                field -> List.of("name", "startDate", "endDate", "attendeeCount", "planningBudget")
                    .contains(field))) {
            throw new InvalidTransitionException("Structural planning changes are locked for this event.");
        }

        ImpactContext ctx = eventImpactService.loadContext(eventId);
        PlanImpactAnalyzer.ImpactPreview impact = planImpactAnalyzer.analyze(
            event, ctx.services(), ctx.currentReadiness(), changedFields);

        changedFields.forEach((field, value) ->
            applyEventField(event, field, value != null ? value.toString() : null));
        eventRepository.save(event);
        briefUnderstandingService.synchronizeFromEventDetails(event, changedFields.keySet());

        List<UUID> highImpactIds = impact.serviceImpacts().stream()
            .filter(si -> si.severity() == PlanImpactAnalyzer.ImpactSeverity.HIGH)
            .map(si -> parseUuid(si.serviceId()))
            .filter(Objects::nonNull)
            .toList();

        if (!highImpactIds.isEmpty()) {
            List<ServiceRequirement> affected = serviceRequirementRepository.findAllById(highImpactIds);
            affected.forEach(s -> { if (isDowngradeable(s.getStatus())) s.setStatus(ServiceRequirementStatus.NEEDS_REVIEW); });
            serviceRequirementRepository.saveAll(affected);
        }

        return dashboardSnapshotService.getByEventId(eventId);
    }

    @Transactional
    public PlanningDashboardSnapshotResponse revertChanges(UUID eventId, UUID batchId) {
        eventRepository.findById(eventId)
            .orElseThrow(() -> new IllegalArgumentException("Event not found: " + eventId));

        List<PlanPatch> patches = planPatchRepository.findByBatchIdAndStatusNot(batchId, PlanPatch.PatchStatus.REJECTED);
        patches.forEach(p -> {
            p.setStatus(PlanPatch.PatchStatus.REJECTED);
            p.setUpdatedAt(applicationTime.now());
        });
        planPatchRepository.saveAll(patches);

        return dashboardSnapshotService.getByEventId(eventId);
    }

    private boolean isDowngradeable(ServiceRequirementStatus status) {
        if (status == null) return false;
        return switch (status) {
            case IDENTIFIED, REQUIRED, OPTIONAL, SCOPED, VALIDATED, READY_FOR_COORDINATION, CONFIRMED -> true;
            default -> false;
        };
    }

    private UUID parseUuid(String id) {
        try { return UUID.fromString(id); }
        catch (IllegalArgumentException ignored) { return null; }
    }

    private void applyEventField(Event event, String field, String value) {
        switch (field) {
            case "name" -> event.setName(value);
            case "description" -> event.setDescription(value);
            case "venueName" -> event.setVenueName(value);
            case "venueAddress" -> event.setVenueAddress(value);
            case "corporateClient" -> event.setCorporateClient(value);
            case "leadPlannerName" -> event.setLeadPlannerName(value);
            case "timezone" -> event.setTimezone(value);
            case "planningCurrency" -> event.setPlanningCurrency(value);
            case "attendeeCount" -> {
                try { event.setAttendeeCount(Integer.parseInt(value)); }
                catch (NumberFormatException ignored) {}
            }
            case "planningBudget" -> {
                try { event.setPlanningBudget(new BigDecimal(value)); }
                catch (NumberFormatException ignored) {}
            }
            case "startDate" -> {
                try { event.setStartDate(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
            case "endDate" -> {
                try { event.setEndDate(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
            case "planningDeadline" -> {
                try { event.setPlanningDeadline(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
        }
    }
}
