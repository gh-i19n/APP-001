package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ProgressCalculatorTest {

    private final ProgressCalculator calc = new ProgressCalculator();

    @Test
    void statusProgressMappings() {
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM)));
        assertEquals(25, calc.serviceProgress(serviceWith(ServiceRequirementStatus.SCOPED, Priority.MEDIUM)));
        assertEquals(50, calc.serviceProgress(serviceWith(ServiceRequirementStatus.VALIDATED, Priority.MEDIUM)));
        assertEquals(75, calc.serviceProgress(serviceWith(ServiceRequirementStatus.READY_FOR_COORDINATION, Priority.MEDIUM)));
        assertEquals(100, calc.serviceProgress(serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM)));
        assertEquals(10, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NEEDS_REVIEW, Priority.MEDIUM)));
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.MEDIUM)));
    }

    @Test
    void workstreamProgressIsPriorityWeightedMean() {
        ServiceRequirement critical = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.CRITICAL);  // 100 × 4
        ServiceRequirement medium = serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM);       // 0 × 2
        Integer progress = calc.workstreamProgress(List.of(critical, medium));
        assertEquals(67, progress); // (100*4 + 0*2) / 6 = 66.67 → rounded
    }

    @Test
    void workstreamProgressExcludesNotApplicable() {
        ServiceRequirement na = serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.CRITICAL);
        ServiceRequirement done = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM);
        assertEquals(100, calc.workstreamProgress(List.of(na, done)));
    }

    @Test
    void emptyOrAllNotApplicableReturnsNull() {
        assertNull(calc.workstreamProgress(List.of()));
        assertNull(calc.workstreamProgress(List.of(
            serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.HIGH))));
    }

    private ServiceRequirement serviceWith(ServiceRequirementStatus status, Priority priority) {
        ServiceRequirement s = new ServiceRequirement();
        s.setStatus(status);
        s.setPriority(priority);
        return s;
    }
}
