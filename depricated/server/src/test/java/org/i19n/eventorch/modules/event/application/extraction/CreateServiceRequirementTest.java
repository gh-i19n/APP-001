package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningBriefRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Verifies a planner can add a service requirement to a workstream via
 * {@link CorporatePlanGenerationService#createServiceRequirement}. The new service must persist with
 * a NEEDS_REVIEW status, the supplied priority and workstream, and a non-null required category.
 */
@SpringBootTest
class CreateServiceRequirementTest {

    @Autowired private CorporatePlanGenerationService service;
    @Autowired private CorporateEventPlanRepository planRepository;
    @Autowired private PlanningBriefRepository briefRepository;
    @Autowired private ServiceRequirementRepository serviceRequirementRepository;

    @Test
    void createsServiceInWorkstreamWithNeedsReviewStatus() {
        CorporateEventPlan plan = seedPlan();

        ServiceRequirement created = service.createServiceRequirement(
            plan.getId(), "Budget tracking", "budget-financial-control", Priority.HIGH);

        assertThat(created.getId()).isNotNull();
        assertThat(created.getServiceName()).isEqualTo("Budget tracking");
        assertThat(created.getStatus()).isEqualTo(ServiceRequirementStatus.NEEDS_REVIEW);
        assertThat(created.getPriority()).isEqualTo(Priority.HIGH);
        assertThat(created.getWorkstreamId()).isEqualTo("budget-financial-control");
        assertThat(created.getCategory()).isNotBlank();

        var all = serviceRequirementRepository
            .findByPlanIdOrderByCategoryAscServiceNameAsc(plan.getId());
        assertThat(all).extracting(ServiceRequirement::getServiceName).contains("Budget tracking");
    }

    @Test
    void defaultsPriorityToMediumWhenOmitted() {
        CorporateEventPlan plan = seedPlan();

        ServiceRequirement created = service.createServiceRequirement(
            plan.getId(), "Governance charter", "stakeholder-governance", null);

        assertThat(created.getPriority()).isEqualTo(Priority.MEDIUM);
    }

    @Test
    void rejectsUnknownPlan() {
        assertThatThrownBy(() -> service.createServiceRequirement(
            UUID.randomUUID(), "Orphan service", "ws", Priority.LOW))
            .isInstanceOf(IllegalArgumentException.class);
    }

    private CorporateEventPlan seedPlan() {
        PlanningBrief brief = new PlanningBrief();
        brief.setOrganizationId(UUID.randomUUID());
        brief.setSourceType("TEXT");
        brief.setRawText("Seed brief");
        brief.setStatus(EventPlanStatus.PLANNING_READY);
        brief.setCreatedBy(UUID.randomUUID());
        brief.setCreatedAt(Instant.now());
        brief.setUpdatedAt(Instant.now());
        brief = briefRepository.save(brief);

        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setBriefId(brief.getId());
        plan.setEventName("Add Service Summit");
        plan.setCategory("CORPORATE_EVENT");
        plan.setStatus(EventPlanStatus.PLANNING_READY);
        plan.setGeneratedPlanJson("{\"eventSummary\":\"Add Service Summit\"}");
        plan.setCreatedBy(UUID.randomUUID());
        plan.setCreatedAt(Instant.now());
        plan.setUpdatedAt(Instant.now());
        return planRepository.save(plan);
    }
}
