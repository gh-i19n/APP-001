package org.i19n.eventorch.modules.event.planning.application;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanObjectiveRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanObjectiveServiceTest {

    @Mock
    private PlanObjectiveRepository objectiveRepository;

    @Mock
    private ConceptBaselineService conceptBaselineService;

    @InjectMocks
    private PlanObjectiveService service;

    @Captor
    private ArgumentCaptor<PlanObjective> objectiveCaptor;

    @Test
    void saveObjectivesPersistsTargetAndMeasurementMethod() {
        UUID planId = UUID.randomUUID();
        PlanObjectiveService.ObjectiveDto dto = new PlanObjectiveService.ObjectiveDto(
            UUID.randomUUID(), 0, "Grow enterprise pipeline", "Lead generation",
            "500 leads", "CRM export", 1
        );

        when(objectiveRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        List<PlanObjectiveService.ObjectiveDto> result = service.saveObjectives(planId, List.of(dto));

        verify(objectiveRepository).save(objectiveCaptor.capture());
        PlanObjective saved = objectiveCaptor.getValue();
        assertThat(saved.getTarget()).isEqualTo("500 leads");
        assertThat(saved.getMeasurementMethod()).isEqualTo("CRM export");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).target()).isEqualTo("500 leads");
        assertThat(result.get(0).measurementMethod()).isEqualTo("CRM export");
    }

    @Test
    void getObjectivesMapsTargetAndMeasurementMethod() {
        UUID planId = UUID.randomUUID();
        PlanObjective objective = new PlanObjective();
        objective.setId(UUID.randomUUID());
        objective.setPlanId(planId);
        objective.setSortOrder(0);
        objective.setText("Grow enterprise pipeline");
        objective.setMetric("Lead generation");
        objective.setTarget("500 leads");
        objective.setMeasurementMethod("CRM export");
        objective.setPriority(1);

        when(objectiveRepository.findByPlanIdOrderByPriorityAscSortOrderAsc(planId))
            .thenReturn(List.of(objective));

        List<PlanObjectiveService.ObjectiveDto> result = service.getObjectives(planId);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).target()).isEqualTo("500 leads");
        assertThat(result.get(0).measurementMethod()).isEqualTo("CRM export");
    }
}
