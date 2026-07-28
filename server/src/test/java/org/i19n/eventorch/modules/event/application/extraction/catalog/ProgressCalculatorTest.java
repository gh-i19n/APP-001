package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ProgressCalculator;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ProgressCalculatorTest {

    private final ProgressCalculator calc = new ProgressCalculator();

    @Test
    void statusProgressMappings() {
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM)));
        assertEquals(80, calc.serviceProgress(serviceWith(ServiceRequirementStatus.SCOPED, Priority.MEDIUM)));
        assertEquals(100, calc.serviceProgress(serviceWith(ServiceRequirementStatus.VALIDATED, Priority.MEDIUM)));
        assertEquals(100,
                calc.serviceProgress(serviceWith(ServiceRequirementStatus.READY_FOR_COORDINATION, Priority.MEDIUM)));
        assertEquals(100, calc.serviceProgress(serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM)));
        assertEquals(10, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NEEDS_REVIEW, Priority.MEDIUM)));
        assertEquals(0, calc.serviceProgress(serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.MEDIUM)));
    }

    @Test
    void plannerDefinitionFieldsCanCompleteServiceProgress() {
        ServiceRequirement scoped = serviceWith(ServiceRequirementStatus.SCOPED, Priority.MEDIUM);
        scoped.setServiceName("Catering");
        scoped.setCategory("Hospitality");
        scoped.setTiming(org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming.EVENT_DAY);
        scoped.setCapabilityType(EventCapability.HOSPITALITY_AND_TRAVEL);
        scoped.setDescription("Meals and service stations");
        scoped.setScopeJson("{\"known\":[\"Lunch\"]}");
        scoped.setTimingDetailsJson("{\"executionWindow\":{\"start\":\"10:00\",\"end\":\"14:00\"}}");
        scoped.setDependenciesJson("{\"dependsOn\":[],\"blocks\":[]}");

        assertEquals(100, calc.serviceProgress(scoped));
    }

    @Test
    void generatedDetailsDoNotCompleteServiceBeforePlannerMarksDefinitionComplete() {
        ServiceRequirement required = serviceWith(ServiceRequirementStatus.REQUIRED, Priority.MEDIUM);
        required.setServiceName("Catering");
        required.setCategory("Hospitality");
        required.setTiming(org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming.EVENT_DAY);
        required.setCapabilityType(EventCapability.HOSPITALITY_AND_TRAVEL);
        required.setDescription("Meals and service stations");
        required.setScopeJson("{\"known\":[\"Lunch\"]}");
        required.setTimingDetailsJson("{\"executionWindow\":{\"start\":\"10:00\",\"end\":\"14:00\"}}");
        required.setDependenciesJson("{\"dependsOn\":[],\"blocks\":[]}");

        assertEquals(60, calc.serviceProgress(required));
    }

    @Test
    void capabilityProgressIsPriorityWeightedMean() {
        ServiceRequirement critical = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.CRITICAL); // 100 × 4
        ServiceRequirement medium = serviceWith(ServiceRequirementStatus.IDENTIFIED, Priority.MEDIUM); // 0 × 2
        Integer progress = calc.capabilityProgress(List.of(critical, medium));
        assertEquals(67, progress); // (100*4 + 0*2) / 6 = 66.67 → rounded
    }

    @Test
    void capabilityProgressExcludesNotApplicable() {
        ServiceRequirement na = serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.CRITICAL);
        ServiceRequirement done = serviceWith(ServiceRequirementStatus.CONFIRMED, Priority.MEDIUM);
        assertEquals(100, calc.capabilityProgress(List.of(na, done)));
    }

    @Test
    void emptyOrAllNotApplicableReturnsNull() {
        assertNull(calc.capabilityProgress(List.of()));
        assertNull(calc.capabilityProgress(List.of(
                serviceWith(ServiceRequirementStatus.NOT_APPLICABLE, Priority.HIGH))));
    }

    private ServiceRequirement serviceWith(ServiceRequirementStatus status, Priority priority) {
        ServiceRequirement s = new ServiceRequirement();
        s.setStatus(status);
        s.setPriority(priority);
        return s;
    }
}
