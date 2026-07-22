package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanObjective;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.PlanObjectiveRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PlanObjectiveService {

    private final PlanObjectiveRepository objectiveRepository;
    private final ConceptBaselineService conceptBaselineService;

    public record ObjectiveDto(
        UUID id, int sortOrder, String text, String metric,
        String target, String measurementMethod, int priority
    ) {}

    public List<ObjectiveDto> getObjectives(UUID planId) {
        return objectiveRepository.findByPlanIdOrderByPriorityAscSortOrderAsc(planId).stream()
            .map(o -> new ObjectiveDto(
                o.getId(), o.getSortOrder(), o.getText(), o.getMetric(),
                o.getTarget(), o.getMeasurementMethod(), o.getPriority()))
            .toList();
    }

    @Transactional
    public List<ObjectiveDto> saveObjectives(UUID planId, List<ObjectiveDto> items) {
        conceptBaselineService.requireEditablePlan(planId);
        objectiveRepository.deleteByPlanId(planId);
        List<PlanObjective> saved = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            ObjectiveDto dto = items.get(i);
            PlanObjective obj = new PlanObjective();
            obj.setId(UUID.randomUUID());
            obj.setPlanId(planId);
            obj.setSortOrder(i);
            obj.setText(dto.text() != null ? dto.text() : "");
            obj.setMetric(dto.metric());
            obj.setTarget(dto.target());
            obj.setMeasurementMethod(dto.measurementMethod());
            obj.setPriority(dto.priority() > 0 ? dto.priority() : 3);
            saved.add(objectiveRepository.save(obj));
        }
        return saved.stream()
            .map(o -> new ObjectiveDto(
                o.getId(), o.getSortOrder(), o.getText(), o.getMetric(),
                o.getTarget(), o.getMeasurementMethod(), o.getPriority()))
            .toList();
    }
}
