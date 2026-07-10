package org.i19n.eventorch.modules.event.planning.application.planning;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.planning.domain.planning.MissingField;
import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.MissingFieldRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.OpenItemServiceConversionRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanningIssueRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OpenItemServiceConversionResponse;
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
class OpenItemRiskConversionServiceTest {

    @Mock private CorporateEventPlanRepository planRepository;
    @Mock private EventRepository eventRepository;
    @Mock private PlanningIssueRepository planningIssueRepository;
    @Mock private MissingFieldRepository missingFieldRepository;
    @Mock private RiskItemRepository riskItemRepository;
    @Mock private OpenItemServiceConversionRepository conversionRepository;

    @InjectMocks
    private OpenItemRiskConversionService service;

    @Test
    void createsRiskItemFromResolvedPlanningIssue() {
        Fixture f = fixture();
        PlanningIssue issue = resolvedIssue(f.eventId(), f.sourceId(), "Outdoor venue may be rained out");
        stubOwnedPlan(f);
        when(planningIssueRepository.findById(f.sourceId())).thenReturn(Optional.of(issue));
        when(riskItemRepository.save(any())).thenAnswer(inv -> persistedRisk(inv.getArgument(0)));
        when(conversionRepository.save(any())).thenAnswer(inv -> persistedConversion(inv.getArgument(0)));

        OpenItemServiceConversionResponse result = service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest(null, "HIGH", "CRITICAL", null, null),
            f.organizationId(),
            f.userId()
        );

        assertThat(result.targetType()).isEqualTo(OpenItemServiceConversion.TargetType.RISK);
        assertThat(result.riskItemId()).isNotNull();
        assertThat(result.riskDescription()).isEqualTo("Outdoor venue may be rained out");
        assertThat(result.serviceRequirementId()).isNull();
        verify(riskItemRepository).save(any(RiskItem.class));
        verify(conversionRepository).save(any(OpenItemServiceConversion.class));
    }

    @Test
    void usesProvidedDescriptionOverSourceAnswer() {
        Fixture f = fixture();
        PlanningIssue issue = resolvedIssue(f.eventId(), f.sourceId(), "original answer");
        stubOwnedPlan(f);
        when(planningIssueRepository.findById(f.sourceId())).thenReturn(Optional.of(issue));
        when(riskItemRepository.save(any())).thenAnswer(inv -> persistedRisk(inv.getArgument(0)));
        when(conversionRepository.save(any())).thenAnswer(inv -> persistedConversion(inv.getArgument(0)));

        OpenItemServiceConversionResponse result = service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest("Catering vendor may cancel last-minute", "MEDIUM", "HIGH", null, null),
            f.organizationId(),
            f.userId()
        );

        assertThat(result.riskDescription()).isEqualTo("Catering vendor may cancel last-minute");
    }

    @Test
    void convertsMissingFieldToRisk() {
        Fixture f = fixture();
        MissingField field = resolvedMissingField(f.planId(), f.sourceId(), "Backup AV equipment not arranged");
        stubOwnedPlan(f);
        when(missingFieldRepository.findById(f.sourceId())).thenReturn(Optional.of(field));
        when(riskItemRepository.save(any())).thenAnswer(inv -> persistedRisk(inv.getArgument(0)));
        when(conversionRepository.save(any())).thenAnswer(inv -> persistedConversion(inv.getArgument(0)));

        OpenItemServiceConversionResponse result = service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.MISSING_FIELD,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest(null, "LOW", "MEDIUM", null, null),
            f.organizationId(),
            f.userId()
        );

        assertThat(result.targetType()).isEqualTo(OpenItemServiceConversion.TargetType.RISK);
        assertThat(result.riskDescription()).isEqualTo("Backup AV equipment not arranged");
    }

    @Test
    void setsMitigationAndLinkedServiceIds() {
        Fixture f = fixture();
        PlanningIssue issue = resolvedIssue(f.eventId(), f.sourceId(), "Permit may be denied");
        stubOwnedPlan(f);
        when(planningIssueRepository.findById(f.sourceId())).thenReturn(Optional.of(issue));
        when(riskItemRepository.save(any())).thenAnswer(inv -> {
            RiskItem risk = inv.getArgument(0);
            assertThat(risk.getMitigation()).isEqualTo("Apply 6 weeks in advance");
            assertThat(risk.getLinkedServiceIdsJson()).contains("svc-1");
            return persistedRisk(risk);
        });
        when(conversionRepository.save(any())).thenAnswer(inv -> persistedConversion(inv.getArgument(0)));

        service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest(null, "MEDIUM", "HIGH", "Apply 6 weeks in advance", List.of("svc-1", "svc-2")),
            f.organizationId(),
            f.userId()
        );
    }

    @Test
    void defaultsLikelihoodAndImpactToMediumWhenNull() {
        Fixture f = fixture();
        PlanningIssue issue = resolvedIssue(f.eventId(), f.sourceId(), "Any risk");
        stubOwnedPlan(f);
        when(planningIssueRepository.findById(f.sourceId())).thenReturn(Optional.of(issue));
        when(riskItemRepository.save(any())).thenAnswer(inv -> {
            RiskItem risk = inv.getArgument(0);
            assertThat(risk.getLikelihood()).isEqualTo(Priority.MEDIUM);
            assertThat(risk.getImpact()).isEqualTo(Priority.MEDIUM);
            return persistedRisk(risk);
        });
        when(conversionRepository.save(any())).thenAnswer(inv -> persistedConversion(inv.getArgument(0)));

        service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest(null, null, null, null, null),
            f.organizationId(),
            f.userId()
        );
    }

    @Test
    void rejectsUnresolvedIssue() {
        Fixture f = fixture();
        PlanningIssue issue = resolvedIssue(f.eventId(), f.sourceId(), "answer");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.OPEN);
        stubOwnedPlan(f);
        when(planningIssueRepository.findById(f.sourceId())).thenReturn(Optional.of(issue));

        assertThatThrownBy(() -> service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest("desc", "HIGH", "HIGH", null, null),
            f.organizationId(),
            f.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("must be resolved");

        verify(riskItemRepository, never()).save(any());
    }

    @Test
    void rejectsDuplicateConversionBeforeCreatingRisk() {
        Fixture f = fixture();
        stubOwnedPlan(f);
        when(conversionRepository.findByPlanIdAndSourceTypeAndSourceId(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId()
        )).thenReturn(Optional.of(new OpenItemServiceConversion()));

        assertThatThrownBy(() -> service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest("desc", "HIGH", "HIGH", null, null),
            f.organizationId(),
            f.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("already been converted");

        verify(planningIssueRepository, never()).findById(any());
        verify(riskItemRepository, never()).save(any());
    }

    @Test
    void rejectsUnauthorizedOrganization() {
        Fixture f = fixture();
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(f.planId());
        plan.setEventId(f.eventId());
        when(planRepository.findById(f.planId())).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(f.eventId(), f.organizationId()))
            .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.convert(
            f.planId(),
            OpenItemServiceConversion.SourceType.PLANNING_ISSUE,
            f.sourceId(),
            new ConvertOpenItemToRiskRequest("desc", "HIGH", "HIGH", null, null),
            f.organizationId(),
            f.userId()
        )).isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("does not belong to this organization");

        verify(riskItemRepository, never()).save(any());
    }

    private void stubOwnedPlan(Fixture f) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(f.planId());
        plan.setEventId(f.eventId());
        Event event = new Event();
        event.setId(f.eventId());
        when(planRepository.findById(f.planId())).thenReturn(Optional.of(plan));
        when(eventRepository.findByIdAndOrganizationId(f.eventId(), f.organizationId()))
            .thenReturn(Optional.of(event));
    }

    private PlanningIssue resolvedIssue(UUID eventId, UUID issueId, String answer) {
        PlanningIssue issue = new PlanningIssue();
        issue.setId(issueId);
        issue.setEventId(eventId);
        issue.setQuestion("What could go wrong?");
        issue.setStatus(PlanningIssue.PlanningIssueStatus.RESOLVED);
        issue.setAnswerJson("{\"value\":\"" + answer + "\"}");
        return issue;
    }

    private MissingField resolvedMissingField(UUID planId, UUID fieldId, String resolvedValue) {
        MissingField field = new MissingField();
        field.setId(fieldId);
        field.setPlanId(planId);
        field.setFieldPath("logistics.backup");
        field.setQuestion("What backup is available?");
        field.setStatus(MissingField.MissingFieldStatus.RESOLVED);
        field.setResolvedValue(resolvedValue);
        return field;
    }

    private RiskItem persistedRisk(RiskItem risk) {
        if (risk.getId() == null) risk.setId(UUID.randomUUID());
        risk.setCreatedAt(Instant.now());
        risk.setUpdatedAt(Instant.now());
        return risk;
    }

    private OpenItemServiceConversion persistedConversion(OpenItemServiceConversion conversion) {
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
