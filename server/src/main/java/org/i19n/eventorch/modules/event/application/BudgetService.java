package org.i19n.eventorch.modules.event.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.Service;
import org.i19n.eventorch.modules.event.infrastructure.ServiceRepository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@org.springframework.stereotype.Service
@RequiredArgsConstructor
public class BudgetService {

    private final ServiceRepository serviceRepository;

    @Transactional(readOnly = true)
    public BudgetSummary calculateBudget(UUID eventId) {
        List<Service> services = serviceRepository.findByEventIdOrderByCreatedAtAsc(eventId);

        BigDecimal totalPlanned = BigDecimal.ZERO;
        BigDecimal totalActual = BigDecimal.ZERO;
        List<BudgetLine> lines = new ArrayList<>();

        for (Service s : services) {
            if (s.getBudgetPlanned() == null && s.getBudgetActual().compareTo(BigDecimal.ZERO) == 0) {
                continue;
            }
            BigDecimal planned = s.getBudgetPlanned() != null ? s.getBudgetPlanned() : BigDecimal.ZERO;
            BigDecimal actual = s.getBudgetActual();
            BigDecimal variance = actual.subtract(planned);

            totalPlanned = totalPlanned.add(planned);
            totalActual = totalActual.add(actual);

            lines.add(new BudgetLine(s.getId(), s.getName(), planned, actual, variance));
        }

        BigDecimal totalVariance = totalActual.subtract(totalPlanned);
        return new BudgetSummary(totalPlanned, totalActual, totalVariance, lines);
    }

    public record BudgetSummary(
        BigDecimal totalPlanned,
        BigDecimal totalActual,
        BigDecimal totalVariance,
        List<BudgetLine> lines
    ) {}

    public record BudgetLine(
        UUID serviceId,
        String serviceName,
        BigDecimal planned,
        BigDecimal actual,
        BigDecimal variance
    ) {}
}
