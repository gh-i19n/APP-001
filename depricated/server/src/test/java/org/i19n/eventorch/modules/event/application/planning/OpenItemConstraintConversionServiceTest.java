package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.OpenItemServiceConversionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.ServiceRequirementRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToConstraintRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OpenItemServiceConversionResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OpenItemConstraintConversionServiceTest {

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

    @InjectMocks
    private OpenItemConstraintConversionService service;

    @Test
    void appendsResolvedIssueAnswerAsConstraintToTargetService() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Venue");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "No amplified music after 22:00");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));
        when(serviceRequirementRepository.save(target)).thenReturn(target);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        OpenItemServiceConversionResponse result = service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(target.getId(), null, "REGULATORY", "HIGH"),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(result.targetType()).isEqualTo(OpenItemServiceConversion.TargetType.CONSTRAINT);
        assertThat(result.serviceRequirementId()).isEqualTo(target.getId());
        assertThat(result.constraintEntryId()).isNotNull();
        assertThat(target.getConstraintsJson()).contains("No amplified music after 22:00");
        assertThat(target.getConstraintsJson()).contains("REGULATORY");
        assertThat(target.getConstraintsJson()).contains("HIGH");
        verify(serviceRequirementRepository).save(target);
    }

    @Test
    void usesProvidedDescriptionOverSourceAnswer() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Catering");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "original answer");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));
        when(serviceRequirementRepository.save(target)).thenReturn(target);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(target.getId(), "Halal only", "DIETARY", "MEDIUM"),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(target.getConstraintsJson()).contains("Halal only");
        assertThat(target.getConstraintsJson()).doesNotContain("original answer");
    }

    @Test
    void appendsToExistingConstraintsJson() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "AV");
        target.setConstraintsJson("[{\"id\":\"existing-id\",\"type\":\"TIMING\",\"description\":\"Setup before 08:00\",\"severity\":\"LOW\"}]");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "4K display required");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));
        when(serviceRequirementRepository.save(target)).thenReturn(target);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(target.getId(), null, "CAPACITY", "MEDIUM"),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(target.getConstraintsJson()).contains("Setup before 08:00");
        assertThat(target.getConstraintsJson()).contains("4K display required");
    }

    @Test
    void convertsMissingFieldToConstraint() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Security");
        MissingField field = resolvedMissingField(fixture.planId(), fixture.sourceId(), "Armed guard required at main entrance");
        stubOwnedPlan(fixture);
        when(missingFieldRepository.findById(fixture.sourceId())).thenReturn(Optional.of(field));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));
        when(serviceRequirementRepository.save(target)).thenReturn(target);
        when(conversionRepository.save(any())).thenAnswer(invocation -> persisted(invocation.getArgument(0)));

        OpenItemServiceConversionResponse result = service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.MISSING_FIELD,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(target.getId(), null, "REGULATORY", "CRITICAL"),
            fixture.organizationId(),
            fixture.userId()
        );

        assertThat(result.targetType()).isEqualTo(OpenItemServiceConversion.TargetType.CONSTRAINT);
        assertThat(target.getConstraintsJson()).contains("Armed guard required at main entrance");
        assertThat(target.getConstraintsJson()).contains("CRITICAL");
    }

    @Test
    void rejectsUnresolvedIssue() {
        Fixture fixture = fixture();
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "answer");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(UUID.randomUUID(), null, null, null),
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
            new ConvertOpenItemToConstraintRequest(UUID.randomUUID(), null, null, null),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("already been converted");

        verify(planningIssueRepository, never()).findById(any());
        verify(serviceRequirementRepository, never()).save(any());
    }

    @Test
    void rejectsServiceFromDifferentPlan() {
        Fixture fixture = fixture();
        UUID otherPlanId = UUID.randomUUID();
        ServiceRequirement foreignService = serviceRequirement(otherPlanId, "Foreign");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "Answer");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(foreignService.getId()))
            .thenReturn(Optional.of(foreignService));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(foreignService.getId(), null, null, null),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("does not belong to this plan");

        verify(serviceRequirementRepository, never()).save(any());
    }

    @Test
    void rejectsMalformedConstraintsJson() {
        Fixture fixture = fixture();
        ServiceRequirement target = serviceRequirement(fixture.planId(), "Logistics");
        target.setConstraintsJson("{not-valid-json}");
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "answer");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));
        when(serviceRequirementRepository.findById(target.getId())).thenReturn(Optional.of(target));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(target.getId(), null, null, null),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("malformed");
    }

    @Test
    void rejectsWhenNoTargetServiceProvided() {
        Fixture fixture = fixture();
        PlanningIssue issue = resolvedIssue(fixture.eventId(), fixture.sourceId(), "answer");
        stubOwnedPlan(fixture);
        when(planningIssueRepository.findById(fixture.sourceId())).thenReturn(Optional.of(issue));

        assertThatThrownBy(() -> service.convert(
            fixture.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            fixture.sourceId(),
            new ConvertOpenItemToConstraintRequest(null, null, null, null),
            fixture.organizationId(),
            fixture.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Target service is required");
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

    private MissingField resolvedMissingField(UUID planId, UUID fieldId, String resolvedValue) {
        MissingField field = new MissingField();
        field.setId(fieldId);
        field.setPlanId(planId);
        field.setFieldPath("security.guardRequirement");
        field.setQuestion("What security is required?");
        field.setStatus(MissingField.MissingFieldStatus.RESOLVED);
        field.setResolvedValue(resolvedValue);
        return field;
    }

    private ServiceRequirement serviceRequirement(UUID planId, String name) {
        ServiceRequirement requirement = new ServiceRequirement();
        requirement.setId(UUID.randomUUID());
        requirement.setPlanId(planId);
        requirement.setServiceName(name);
        requirement.setActive(true);
        return requirement;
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
