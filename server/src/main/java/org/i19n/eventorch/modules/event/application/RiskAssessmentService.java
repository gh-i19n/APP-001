package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.Service;
import org.i19n.eventorch.modules.event.domain.ServiceStatus;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class RiskAssessmentService {

    private final ServiceRepository serviceRepository;

    @Transactional(readOnly = true)
    public List<Risk> assessRisks(UUID eventId) {
        List<Service> services = serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);
        List<Risk> risks = new ArrayList<>();

        for (Service svc : services) {
            if (svc.getProviderId() == null && svc.getStatus() != ServiceStatus.COMPLETED) {
                risks.add(new Risk(
                    UUID.nameUUIDFromBytes(("unassigned-" + svc.getId()).getBytes()),
                    "unassigned",
                    svc.getName() + " has no provider assigned. Service cannot move past NOT_ASSIGNED status without a provider.",
                    "high",
                    List.of(svc.getId()),
                    "Assign a provider to " + svc.getName() + " from the provider directory."
                ));
            }

            if (svc.getStatus() == ServiceStatus.BLOCKED) {
                risks.add(new Risk(
                    UUID.nameUUIDFromBytes(("blocked-" + svc.getId()).getBytes()),
                    "blocked_service",
                    svc.getName() + " is currently blocked and cannot progress.",
                    "critical",
                    List.of(svc.getId()),
                    "Investigate and resolve the blocking issue on " + svc.getName() + "."
                ));
            }

            if (svc.getBudgetPlanned() != null && svc.getBudgetPlanned().compareTo(BigDecimal.ZERO) <= 0) {
                risks.add(new Risk(
                    UUID.nameUUIDFromBytes(("budget-" + svc.getId()).getBytes()),
                    "budget_gap",
                    svc.getName() + " has no budget allocated.",
                    "medium",
                    List.of(svc.getId()),
                    "Allocate a budget for " + svc.getName() + "."
                ));
            }
        }

        if (services.isEmpty()) {
            risks.add(new Risk(
                UUID.nameUUIDFromBytes(("empty-event-" + eventId).getBytes()),
                "missing_provider",
                "No services defined for this event blueprint.",
                "high",
                List.of(),
                "Add at least one service to the event blueprint."
            ));
        }

        return risks;
    }

    public record Risk(
        UUID id,
        String category,
        String description,
        String severity,
        List<UUID> relatedServiceIds,
        String suggestedAction
    ) {}
}
