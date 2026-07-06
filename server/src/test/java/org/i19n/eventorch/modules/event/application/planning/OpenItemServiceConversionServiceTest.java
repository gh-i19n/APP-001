package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.planning.application.extraction.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.OpenItemServiceConversionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToServiceRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OpenItemServiceConversionServiceTest {

    @Mock
    private CorporateEventPlanRepository planRepository;
    @Mock
    private EventRepository eventRepository;
    @Mock
    private PlanningIssueRepository planningIssueRepository;
    @Mock
    private MissingFieldRepository missingFieldRepository;
    @Mock
    private ServiceRequirementRepository serviceRequirementRepository;
    @Mock
    private OpenItemServiceConversionRepository conversionRepository;
    @Mock
    private CorporatePlanGenerationService planGenerationService;

    @InjectMocks
    private OpenItemServiceConversionService service;

    @Test
    void appendsResolvedIssueAnswerToExistingService() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Registration");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "Dedicated VIP desk");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));
        when(serviceRequirementRepository.save(target)).thenReturn(target);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        var result = service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            existingRequest(target.getId()),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(result.serviceRequirementId()).isEqualTo(target.getId());
        assertThat(target.getRequirementsJson()).contains("Dedicated VIP desk");
        assertThat(target.getRequirementsJson()).contains("PLANNING_ISSUE");
        verify(serviceRequirementRepository).save(target);
    }

    @Test
    void createsServiceAndAttachesRequirement() {
        Fixture fixture = fixture();
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "Provide live captions");
        ServiceRequirement created = serviceRequirement(fixture.planId(), "Accessibility support");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(planGenerationService.createServiceRequirement(
            fixture.planId(),
            "Accessibility support",
            "accessibility",
            Priority.HIGH,
            "ACCESSIBILITY_AND_INCLUSION",
            ServiceTiming.EVENT_DAY,
            "Audience accessibility delivery",
            "Accessibility Lead"
        )).thenReturn(created);
        when(serviceRequirementRepository.save(created)).thenReturn(created);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        var result = service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToServiceRequest(
                OpenItemServiceConversion.ConversionMode.NEW_SERVICE,
                null,
                "Accessibility support",
                "accessibility",
                Priority.HIGH,
                "ACCESSIBILITY_AND_INCLUSION",
                ServiceTiming.EVENT_DAY,
                "Audience accessibility delivery",
                "Accessibility Lead",
                null
            ),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(result.serviceRequirementId()).isEqualTo(created.getId());
        assertThat(created.getRequirementsJson()).contains("Provide live captions");
    }

    @Test
    void rejectsUnresolvedIssue() {
        Fixture fixture = fixture();
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "Answer");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            existingRequest(UUID.randomUUID()),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("must be resolved");
    }

    @Test
    void rejectsDuplicateConversionBeforeMutatingService() {
        Fixture fixture = fixture();
        stubOwnedPlan(fixture);
        when(conversionRepository.findByPlanIdAndSourceTypeAndSourceId(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId()
        )).thenReturn(Optional.of(new OpenItemServiceConversion()));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            existingRequest(UUID.randomUUID()),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("already been converted");

        verify(planningIssueRepository, never()).findById(any());
        verify(serviceRequirementRepository, never()).save(any());
    }

    @Test
    void listsConvertedItemsForOwnedPlan() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Communications");
        OpenItemServiceConversion conversion = new OpenItemServiceConversion();
        conversion.setId(UUID.randomUUID());
        conversion.setPlanId(fixture.planId());
        conversion.setSourceType(OpenItemServiceConversion.SourceType.PLANNING_ISSUE);
        conversion.setSourceId(fixture.sourceId());
        conversion.setConversionMode(OpenItemServiceConversion.ConversionMode.EXISTING_SERVICE);
        conversion.setServiceRequirementId(target.getId());
        conversion.setCreatedAt(Instant.now());
        stubOwnedPlan(fixture);
        when(conversionRepository.findAllByPlanIdOrderByCreatedAtDesc(fixture.planId()))
            .thenReturn(List.of(conversion));
        when(serviceRequirementRepository.findById(target.getId()))
            .thenReturn(Optional.of(target));

        var result = service.list(fixture.planId(), fixture.organizationId());

        assertThat(result).singleElement().satisfies(item -> {
            assertThat(item.sourceId()).isEqualTo(fixture.sourceId());
            assertThat(item.serviceRequirementId()).isEqualTo(target.getId());
            assertThat(item.serviceName()).isEqualTo("Communications");
        });
    }

    private void stubOwnedPlan(Fixture fixture) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(fixture.planId());
        plan.setEventId(fixture.eventId());
        Event event = new Event();
        event.setId(fixture.eventId());
        when(planRepository.findById(fixture.planId())).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(
            fixture.eventId(),
            fixture.organizationId()
        )).thenReturn(Optional.of(event));
    }

    private PlanningIssue resolvedIssue(UUID eventId, UUID issueId, String answer) {
        PlanningIssue issue = new PlanningIssue();
        issue.setId(issueId);
        issue.setEventId(eventId);
        issue.setQuestion("What is required?");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
        issue.setAnswerJson("{\"value\":\"" + answer + "\"}");
        return issue;
    }

    private ServiceRequirement serviceRequirement(UUID planId, String name) {
        ServiceRequirement requirement = new ServiceRequirement();
        requirement.setId(UUID.randomUUID());
        requirement.setPlanId(planId);
        requirement.setServiceName(name);
        requirement.setPriority(Priority.HIGH);
        requirement.setActive(true);
        return requirement;
    }

    private ConvertOpenItemToServiceRequest existingRequest(UUID targetId) {
        return new ConvertOpenItemToServiceRequest(
            OpenItemServiceConversion.ConversionMode.EXISTING_SERVICE,
            targetId,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null
        );
    }

    private OpenItemServiceConversion persisted(OpenItemServiceConversion conversion) {
        conversion.setId(UUID.randomUUID());
        conversion.setCreatedAt(Instant.now());
        conversion.setUpdatedAt(Instant.now());
        return conversion;
    }

    private Fixture fixture() {
        return new Fixture(
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            UUID.randomUUID()
        );
    }

    private record Fixture(
        UUID planId,
        UUID eventId,
        UUID sourceId,
        UUID organizationId,
        UUID userId
    ) {}
}
